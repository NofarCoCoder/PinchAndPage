// import-worker: reads queued bulk-import photos into recipes, in the background.
//
// A scheduled database job (pg_cron + pg_net) calls this once a minute while
// photos are waiting, with a key kept in the database vault. One worker runs at
// a time (a lease row), and it reads photos one after another (about three a
// minute), which keeps Gemini's free tier comfortable. Each recipe goes straight into
// the chosen cookbook, marked "needs review"; each photo is deleted once read.
// When Gemini is busy the photo waits and is retried later (up to 6 tries).
import { adminClient } from '../_shared/auth.ts';
import { extractRecipeWithAi } from '../_shared/ai.ts';
import { HttpError, json } from '../_shared/http.ts';
import { normalizeDraft } from '../_shared/recipe-parse.ts';
import { encodeBase64 } from '../_shared/base64.ts';

const BUCKET = 'import-temp';
/**
 * A new photo is only started in the first 30 s of a run: one Gemini call can take
 * up to ~115 s in the worst case, and Edge Functions stop at 150 s.
 */
const START_WINDOW_MS = 30_000;
const LEASE_SECONDS = 160;
const MAX_TRIES = 6;
/** A photo that hasn't arrived a day after the batch started is given up on. */
const UPLOAD_WAIT_MS = 24 * 60 * 60 * 1000;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
/** A short pause between photos keeps well under the free tier's requests per minute. */
const PAUSE_MS = 3_000;

type Job = {
  id: string;
  batch_id: string;
  owner_id: string;
  path: string;
  attempts: number;
  created_at: string;
};
type Admin = ReturnType<typeof adminClient>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const later = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

async function settle(admin: Admin, job: Job, fields: Record<string, unknown>) {
  await admin.from('import_jobs').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', job.id);
}

/** Marks the batch finished once none of its photos is waiting or being read. */
async function finishBatchIfDone(admin: Admin, batchId: string) {
  const { count } = await admin
    .from('import_jobs')
    .select('id', { count: 'exact', head: true })
    .eq('batch_id', batchId)
    .in('status', ['waiting', 'working']);
  if (!count) {
    await admin.from('import_batches').update({ finished_at: new Date().toISOString() }).eq('id', batchId).is('finished_at', null);
  }
}

/** Reads one photo. Returns false when the AI is busy, so this run should stop. */
async function processJob(admin: Admin, job: Job): Promise<boolean> {
  const { data: file, error: downloadError } = await admin.storage.from(BUCKET).download(job.path);
  if (downloadError || !file) {
    // Still uploading from the phone (iOS may send it later). Don't count this as a try.
    const waitedTooLong = Date.now() - new Date(job.created_at).getTime() > UPLOAD_WAIT_MS;
    await settle(admin, job, waitedTooLong
      ? { status: 'failed', error: 'photo never arrived' }
      : { status: 'waiting', attempts: job.attempts - 1, next_try_at: later(1) });
    return true;
  }

  const { data: batch } = await admin.from('import_batches').select('book_id').eq('id', job.batch_id).maybeSingle();
  if (!batch) {
    await admin.storage.from(BUCKET).remove([job.path]);
    return true;
  }

  try {
    if (file.size > MAX_PHOTO_BYTES) throw new HttpError(413, 'photo_too_large', 'too large');
    const mimeType = file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
    const ai = await extractRecipeWithAi({
      hint: 'This photo shows a recipe (a printed page, a cookbook page or a handwritten card). Transcribe it.',
      images: [{ mimeType, base64: encodeBase64(new Uint8Array(await file.arrayBuffer())) }],
    });
    if (!ai.isRecipe) throw new HttpError(422, 'not_a_recipe', 'not a recipe');
    const draft = normalizeDraft({ ...ai, prepTime: ai.prepTime ?? undefined, difficulty: ai.difficulty ?? undefined, sourceType: 'photo' });
    if (!draft.title || !draft.ingredients.length || !draft.instructions) {
      throw new HttpError(422, 'not_a_recipe', 'incomplete');
    }

    const { data: recipe, error: insertError } = await admin
      .from('recipes')
      .insert({
        book_id: batch.book_id,
        title: draft.title,
        ingredients: draft.ingredients,
        instructions: draft.instructions,
        prep_time: draft.prepTime ?? null,
        difficulty: draft.difficulty ?? null,
        tags: draft.tags ?? [],
        source_type: 'photo',
        needs_review: true,
      })
      .select('id')
      .single();
    if (insertError || !recipe) throw insertError ?? new Error('recipe not saved');

    await settle(admin, job, { status: 'done', recipe_id: recipe.id, error: null });
    await admin.storage.from(BUCKET).remove([job.path]);
    return true;
  } catch (error) {
    const code = error instanceof HttpError ? error.code : 'internal';
    const busy = code === 'ai_busy' || code === 'ai_timeout' || code === 'ai_failed' || code === 'internal';
    if (busy && job.attempts < MAX_TRIES) {
      // Wait 2, 4, 8… minutes (at most 30) and try again.
      await settle(admin, job, { status: 'waiting', next_try_at: later(Math.min(30, 2 ** job.attempts)), error: code });
      return code === 'internal';
    }
    await settle(admin, job, { status: code === 'not_a_recipe' ? 'not_recipe' : 'failed', error: code });
    await admin.storage.from(BUCKET).remove([job.path]);
    return true;
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const admin = adminClient();

  const key = req.headers.get('x-worker-key') ?? '';
  const { data: allowed } = key ? await admin.rpc('import_worker_key_ok', { candidate: key }) : { data: false };
  if (!allowed) return json({ error: 'forbidden' }, 403);

  const { data: lease } = await admin.rpc('take_import_worker_lease', { seconds: LEASE_SECONDS });
  if (!lease) return json({ skipped: 'another worker is running' });

  const started = Date.now();
  let read = 0;
  try {
    while (Date.now() - started < START_WINDOW_MS) {
      const { data: jobs, error } = await admin.rpc('claim_import_job');
      if (error) throw error;
      const job = (jobs as Job[] | null)?.[0];
      if (!job) break;
      const keepGoing = await processJob(admin, job);
      await finishBatchIfDone(admin, job.batch_id);
      read += 1;
      if (!keepGoing) break;
      await sleep(PAUSE_MS);
    }
  } catch (error) {
    console.error('import worker failed', error);
  } finally {
    await admin.rpc('release_import_worker_lease');
  }
  return json({ read });
});
