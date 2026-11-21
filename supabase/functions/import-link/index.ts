// import-link: turns a recipe URL (website or TikTok) into a RecipeDraft.
//   1. schema.org Recipe data embedded in the page (no AI, no cost)
//   2. TikTok: the video caption, read with AI
//   3. Otherwise: the page text, read with AI
// The user always reviews the draft in the app before anything is saved.
import { adminClient, consumeImportQuota, requireUser } from '../_shared/auth.ts';
import { aiConfigured, extractRecipeWithAi } from '../_shared/ai.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';
import {
  extractJsonLdRecipe,
  extractMeta,
  htmlToText,
  isPublicHttpUrl,
  isTikTokUrl,
  normalizeDraft,
  type RecipeDraft,
} from '../_shared/recipe-parse.ts';

const MAX_PAGE_BYTES = 3 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 5;
const RATE_LIMIT = { perHour: 20, perDay: 100 };
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15 PinchAndPage/1.0';

/** Fetches a public page, re-checking every redirect hop so it can't be bounced to a private address. */
async function fetchPublicPage(startUrl: string): Promise<{ html: string; finalUrl: string }> {
  let url = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isPublicHttpUrl(url)) {
      throw new HttpError(400, 'invalid_url', 'That link can’t be imported. Please use a public recipe web page.');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' },
      });
    } catch {
      throw new HttpError(502, 'fetch_failed', 'We couldn’t open that page. Check the link and try again.');
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (!location) break;
      url = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new HttpError(
        502,
        'fetch_failed',
        response.status === 403 || response.status === 401
          ? 'That site doesn’t allow importing. Try copying the recipe in manually.'
          : 'We couldn’t open that page. Check the link and try again.'
      );
    }
    const type = response.headers.get('content-type') ?? '';
    if (type && !/html|xml|text\/plain/i.test(type)) {
      await response.body?.cancel();
      throw new HttpError(415, 'not_a_page', 'That link isn’t a web page with a recipe.');
    }

    // Read at most MAX_PAGE_BYTES.
    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_PAGE_BYTES) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }
    const bytes = new Uint8Array(Math.min(size, MAX_PAGE_BYTES));
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk.subarray(0, bytes.length - offset), offset);
      offset += chunk.byteLength;
      if (offset >= bytes.length) break;
    }
    return { html: new TextDecoder().decode(bytes), finalUrl: url };
  }
  throw new HttpError(502, 'fetch_failed', 'That link redirects too many times.');
}

async function tiktokCaption(url: string): Promise<{ caption: string; author?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!response.ok) throw new Error(`oembed ${response.status}`);
    const data = await response.json();
    const caption = typeof data?.title === 'string' ? data.title.trim() : '';
    if (!caption) throw new Error('empty caption');
    return { caption, author: typeof data?.author_name === 'string' ? data.author_name : undefined };
  } catch {
    throw new HttpError(
      422,
      'tiktok_unreadable',
      'We couldn’t read that TikTok. Make sure the video is public, or add the recipe manually.'
    );
  } finally {
    clearTimeout(timer);
  }
}

function aiDraftToRecipe(ai: Awaited<ReturnType<typeof extractRecipeWithAi>>, sourceUrl: string): RecipeDraft {
  if (!ai.isRecipe) {
    throw new HttpError(422, 'not_a_recipe', 'We couldn’t find a recipe on that page.');
  }
  const draft = normalizeDraft({ ...ai, prepTime: ai.prepTime ?? undefined, difficulty: ai.difficulty ?? undefined, sourceType: 'link', sourceUrl });
  if (!draft.title && !draft.ingredients.length && !draft.instructions) {
    throw new HttpError(422, 'not_a_recipe', 'We couldn’t find a recipe on that page.');
  }
  return draft;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);

  try {
    const admin = adminClient();
    const user = await requireUser(req, admin);
    const body = await readJson<{ url?: unknown }>(req);
    const url = typeof body.url === 'string' ? body.url.trim() : '';
    if (!url || url.length > 2048 || !isPublicHttpUrl(url)) {
      throw new HttpError(400, 'invalid_url', 'Paste a full link that starts with https://');
    }

    await consumeImportQuota(admin, user.id, 'link', RATE_LIMIT);

    if (isTikTokUrl(url)) {
      const { caption, author } = await tiktokCaption(url);
      const ai = await extractRecipeWithAi({
        hint: `This is the caption of a TikTok recipe video${author ? ` by ${author}` : ''}. Extract the recipe it describes. Captions are often brief: use low confidence for anything not stated.`,
        text: caption,
      });
      return json({ draft: aiDraftToRecipe(ai, url), method: 'caption' });
    }

    const { html, finalUrl } = await fetchPublicPage(url);

    const structured = extractJsonLdRecipe(html);
    if (structured) {
      return json({ draft: { ...structured, sourceType: 'link', sourceUrl: url }, method: 'structured' });
    }

    if (!aiConfigured()) {
      throw new HttpError(
        422,
        'no_structured_recipe',
        'This page has no recipe data we can read automatically. Please add it manually for now.'
      );
    }

    const title = extractMeta(html, 'og:title') ?? '';
    const description = extractMeta(html, 'og:description') ?? '';
    const pageText = htmlToText(html);
    const ai = await extractRecipeWithAi({
      hint: `Extract the recipe from this web page (${finalUrl}).`,
      text: [title && `Title: ${title}`, description && `Description: ${description}`, pageText].filter(Boolean).join('\n\n'),
    });
    return json({ draft: aiDraftToRecipe(ai, url), method: 'ai' });
  } catch (error) {
    return errorResponse(error);
  }
});
