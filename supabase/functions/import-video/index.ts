// import-video: reads a recipe from one short video the person saved (a TikTok,
// a Reel, a phone recording) — what is said, what is shown on screen and an
// optional caption — and returns a RecipeDraft for review. The video sits in the
// private import-temp bucket at "<user-id>/…" and is always deleted afterwards.
import { adminClient, consumeImportQuota, requireUser } from '../_shared/auth.ts';
import { extractRecipeFromVideo, videoAiConfigured } from '../_shared/ai.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';
import { normalizeDraft } from '../_shared/recipe-parse.ts';

const BUCKET = 'import-temp';
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
// Shares the photo allowance: both are the heavier AI reads.
const RATE_LIMIT = { perHour: 10, perDay: 40 };

function validPath(raw: unknown, userId: string): string {
  const path = typeof raw === 'string' ? raw : '';
  const parts = path.split('/');
  if (parts.length < 2 || parts[0] !== userId || parts.some((part) => !part || part === '..' || part === '.')) {
    throw new HttpError(403, 'forbidden', 'That video can’t be read.');
  }
  return path;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);

  const admin = adminClient();
  let path = '';
  try {
    const user = await requireUser(req, admin);
    const body = await readJson<{ path?: unknown; caption?: unknown }>(req);
    path = validPath(body.path, user.id);
    const caption = typeof body.caption === 'string' ? body.caption.trim().slice(0, 4000) : undefined;

    if (!videoAiConfigured()) {
      throw new HttpError(503, 'ai_not_configured', 'Reading videos needs the Gemini key. Please add the recipe manually for now.');
    }
    await consumeImportQuota(admin, user.id, 'photo', RATE_LIMIT);

    const { data: signed, error: signError } = await admin.storage.from(BUCKET).createSignedUrl(path, 600);
    if (signError || !signed?.signedUrl) {
      throw new HttpError(404, 'video_missing', 'The video didn’t upload. Please try again.');
    }
    const download = await fetch(signed.signedUrl);
    const size = Number(download.headers.get('content-length') ?? 0);
    const mimeType = (download.headers.get('content-type') ?? '').split(';')[0].trim();
    if (!download.ok || !download.body) {
      await download.body?.cancel();
      throw new HttpError(404, 'video_missing', 'The video didn’t upload. Please try again.');
    }
    if (!ALLOWED_TYPES.has(mimeType)) {
      await download.body.cancel();
      throw new HttpError(415, 'video_type', 'Please use an MP4 or MOV video.');
    }
    if (!size || size > MAX_VIDEO_BYTES) {
      await download.body.cancel();
      throw new HttpError(413, 'video_too_large', 'That video is too large. Use one under 100 MB.');
    }

    const ai = await extractRecipeFromVideo({ body: download.body, size, mimeType, caption });
    if (!ai.isRecipe) {
      throw new HttpError(422, 'not_a_recipe', 'We couldn’t find a recipe in this video.');
    }
    const draft = normalizeDraft({
      ...ai,
      prepTime: ai.prepTime ?? undefined,
      difficulty: ai.difficulty ?? undefined,
    });
    if (!draft.title && !draft.ingredients.length && !draft.instructions) {
      throw new HttpError(422, 'not_a_recipe', 'We couldn’t find a recipe in this video.');
    }
    return json({ draft, method: 'video' });
  } catch (error) {
    return errorResponse(error);
  } finally {
    if (path) {
      const { error } = await admin.storage.from(BUCKET).remove([path]);
      if (error) console.warn('import-video: could not delete the upload', error.message);
    }
  }
});
