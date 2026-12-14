// import-batch: starts or cancels a bulk photo import.
//
// POST { action: "start", bookId, count } → creates a batch of `count` jobs (1–100)
//   and answers with the storage paths the app uploads the photos to
//   (import-temp/<user>/bulk/<batch>/<n>.jpg). The import-worker function reads
//   them in the background, so the app can be closed while it works.
// POST { action: "cancel", batchId } → stops the photos not read yet and deletes them.
import { adminClient, requireUser } from '../_shared/auth.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';

const BUCKET = 'import-temp';
const MAX_PHOTOS = 100;
/** Photos a person may send in bulk per day, so one account can't use up the AI allowance. */
const DAILY_PHOTOS = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);

  const admin = adminClient();
  try {
    const user = await requireUser(req, admin);
    const body = await readJson<{ action?: string; bookId?: unknown; count?: unknown; batchId?: unknown }>(req);

    if (body.action === 'cancel') {
      const batchId = typeof body.batchId === 'string' && UUID.test(body.batchId) ? body.batchId : '';
      const { data: batch } = await admin.from('import_batches').select('id').eq('id', batchId).eq('owner_id', user.id).maybeSingle();
      if (!batch) throw new HttpError(404, 'not_found', 'That import was not found.');
      const { data: open } = await admin
        .from('import_jobs')
        .update({ status: 'failed', error: 'cancelled', updated_at: new Date().toISOString() })
        .eq('batch_id', batchId)
        .eq('status', 'waiting')
        .select('path');
      const paths = (open ?? []).map((row) => row.path as string);
      if (paths.length) await admin.storage.from(BUCKET).remove(paths);
      const { count } = await admin
        .from('import_jobs')
        .select('id', { count: 'exact', head: true })
        .eq('batch_id', batchId)
        .eq('status', 'working');
      if (!count) await admin.from('import_batches').update({ finished_at: new Date().toISOString() }).eq('id', batchId);
      return json({ cancelled: paths.length });
    }

    if (body.action !== 'start') throw new HttpError(400, 'bad_request', 'Unknown action.');
    if (!Deno.env.get('GEMINI_API_KEY') && !Deno.env.get('OPENAI_API_KEY')) {
      throw new HttpError(503, 'ai_not_configured', 'Smart import is not set up yet. Please add the recipe manually for now.');
    }
    const count = typeof body.count === 'number' ? Math.floor(body.count) : 0;
    if (count < 1) throw new HttpError(400, 'no_photos', 'Add at least one photo of the recipe.');
    if (count > MAX_PHOTOS) throw new HttpError(400, 'too_many_photos', `Choose up to ${MAX_PHOTOS} photos at a time.`);

    const bookId = typeof body.bookId === 'string' && UUID.test(body.bookId) ? body.bookId : '';
    const { data: book } = await admin.from('books').select('id').eq('id', bookId).eq('owner_id', user.id).maybeSingle();
    if (!book) throw new HttpError(404, 'book_not_found', 'Choose one of your cookbooks.');

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: recent, error: recentError } = await admin
      .from('import_batches')
      .select('total')
      .eq('owner_id', user.id)
      .gte('created_at', since);
    if (recentError) throw recentError;
    const used = (recent ?? []).reduce((sum, row) => sum + (row.total as number), 0);
    if (used + count > DAILY_PHOTOS) {
      throw new HttpError(429, 'rate_limited', `You can send up to ${DAILY_PHOTOS} photos a day. Please try again tomorrow.`, {
        'Retry-After': '86400',
      });
    }

    const { data: batch, error: batchError } = await admin
      .from('import_batches')
      .insert({ owner_id: user.id, book_id: bookId, total: count })
      .select('id')
      .single();
    if (batchError || !batch) throw batchError ?? new Error('batch not created');

    const paths = Array.from({ length: count }, (_, index) => `${user.id}/bulk/${batch.id}/${index + 1}.jpg`);
    const { error: jobsError } = await admin.from('import_jobs').insert(
      paths.map((path, index) => ({ batch_id: batch.id, owner_id: user.id, position: index + 1, path }))
    );
    if (jobsError) {
      await admin.from('import_batches').delete().eq('id', batch.id);
      throw jobsError;
    }
    return json({ batchId: batch.id, paths });
  } catch (error) {
    return errorResponse(error);
  }
});
