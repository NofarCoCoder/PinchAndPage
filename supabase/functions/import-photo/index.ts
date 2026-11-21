// import-photo: reads 1–5 photos of a recipe (printed or handwritten) from the
// private import-temp bucket and returns a RecipeDraft with a per-field confidence
// hint. The uploads are always deleted afterwards, whether reading worked or not.
import { adminClient, consumeImportQuota, requireUser } from '../_shared/auth.ts';
import { extractRecipeWithAi } from '../_shared/ai.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';
import { normalizeDraft } from '../_shared/recipe-parse.ts';
import { encodeBase64 } from '../_shared/base64.ts';

const BUCKET = 'import-temp';
const MAX_PAGES = 5;
const MAX_PAGE_BYTES = 10 * 1024 * 1024;
const RATE_LIMIT = { perHour: 10, perDay: 40 };
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

/** Paths must sit directly in the caller's own folder: "<user-id>/<file>". */
function validPaths(raw: unknown, userId: string): string[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpError(400, 'no_photos', 'Add at least one photo of the recipe.');
  }
  if (raw.length > MAX_PAGES) {
    throw new HttpError(400, 'too_many_photos', `Use at most ${MAX_PAGES} photos for one recipe.`);
  }
  return raw.map((value) => {
    const path = typeof value === 'string' ? value : '';
    const parts = path.split('/');
    if (parts.length < 2 || parts[0] !== userId || parts.some((part) => !part || part === '..' || part === '.')) {
      throw new HttpError(403, 'forbidden', 'Those photos can’t be read.');
    }
    return path;
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);

  const admin = adminClient();
  let paths: string[] = [];
  try {
    const user = await requireUser(req, admin);
    const body = await readJson<{ paths?: unknown }>(req);
    paths = validPaths(body.paths, user.id);

    await consumeImportQuota(admin, user.id, 'photo', RATE_LIMIT);

    const images: { mimeType: string; base64: string }[] = [];
    for (const path of paths) {
      const { data, error } = await admin.storage.from(BUCKET).download(path);
      if (error || !data) {
        throw new HttpError(404, 'photo_missing', 'One of the photos didn’t upload. Please try again.');
      }
      if (data.size > MAX_PAGE_BYTES) {
        throw new HttpError(413, 'photo_too_large', 'One of the photos is too large. Please retake it.');
      }
      const mimeType = data.type || 'image/jpeg';
      if (!ALLOWED_TYPES.has(mimeType)) {
        throw new HttpError(415, 'photo_type', 'Please use JPEG or PNG photos.');
      }
      images.push({ mimeType, base64: encodeBase64(new Uint8Array(await data.arrayBuffer())) });
    }

    const ai = await extractRecipeWithAi({
      hint:
        images.length > 1
          ? `These ${images.length} photos are consecutive pages of ONE recipe, in order. Combine them into a single recipe.`
          : 'This photo shows a recipe (a printed page or a handwritten card). Transcribe it.',
      images,
    });

    if (!ai.isRecipe) {
      throw new HttpError(422, 'not_a_recipe', 'We couldn’t find a recipe in these photos. Try a closer, brighter photo.');
    }

    const draft = normalizeDraft({
      ...ai,
      prepTime: ai.prepTime ?? undefined,
      difficulty: ai.difficulty ?? undefined,
      sourceType: 'photo',
    });
    return json({ draft, method: 'ai', pages: images.length });
  } catch (error) {
    return errorResponse(error);
  } finally {
    if (paths.length) {
      const { error } = await admin.storage.from(BUCKET).remove(paths);
      if (error) console.error('failed to delete import photos', error.message);
    }
  }
});
