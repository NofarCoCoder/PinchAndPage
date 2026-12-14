// import-link: turns a recipe URL (website or TikTok) into a RecipeDraft.
//   1. schema.org Recipe data embedded in the page (no AI, no cost)
//   2. TikTok: the text the video was posted with (its caption), read with AI.
//      If the caption has no recipe, the video itself is fetched (best effort:
//      TikTok often blocks this) and Gemini reads what is said and shown.
//   3. Otherwise: the page text, read with AI
// The user always reviews the draft in the app before anything is saved.
import { adminClient, consumeImportQuota, requireUser } from '../_shared/auth.ts';
import { aiConfigured, extractRecipeFromVideo, extractRecipeWithAi, videoAiConfigured } from '../_shared/ai.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';
import {
  extractJsonLdRecipe,
  extractMeta,
  htmlToText,
  isPublicHttpUrl,
  isTikTokShortUrl,
  isTikTokUrl,
  canonicalTikTokUrl,
  tiktokDescriptionFromHtml,
  tiktokVideoUrlFromHtml,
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

const TIKTOK_UNREADABLE = new HttpError(
  422,
  'tiktok_unreadable',
  'We couldn’t read that TikTok. Save the video to your phone and use “From a video”, or paste the recipe text.'
);
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
/** Only try the video when there is time left (Edge Functions stop at 150 s). */
const VIDEO_ATTEMPT_DEADLINE_MS = 30_000;

/** Where a share link leads: follows redirects only (each hop re-checked), without reading the page. */
async function followRedirects(startUrl: string): Promise<string> {
  let url = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isPublicHttpUrl(url)) throw TIKTOK_UNREADABLE;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': USER_AGENT },
      });
      await response.body?.cancel();
      const location = response.status >= 300 && response.status < 400 ? response.headers.get('location') : null;
      if (!location) return url;
      url = new URL(location, url).toString();
    } catch (error) {
      console.warn('tiktok short link failed:', error instanceof Error ? error.message : String(error));
      throw TIKTOK_UNREADABLE;
    } finally {
      clearTimeout(timer);
    }
  }
  return url;
}

/** TikTok's official caption lookup (oEmbed). Undefined when TikTok refuses. */
async function tiktokOembed(url: string): Promise<{ caption: string; author?: string } | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!response.ok) {
      console.warn(`tiktok oembed refused: HTTP ${response.status}`);
      await response.body?.cancel();
      return undefined;
    }
    const data = await response.json();
    const caption = typeof data?.title === 'string' ? data.title.trim() : '';
    if (!caption) {
      console.warn('tiktok oembed: empty caption');
      return undefined;
    }
    return { caption, author: typeof data?.author_name === 'string' ? data.author_name : undefined };
  } catch (error) {
    console.warn('tiktok oembed failed:', error instanceof Error ? error.message : String(error));
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/** The full video address for any TikTok link (short share links are followed). */
async function resolveTikTokUrl(url: string): Promise<string> {
  let videoUrl = url;
  if (isTikTokShortUrl(url)) {
    videoUrl = await followRedirects(url);
    if (!isTikTokUrl(videoUrl) || isTikTokShortUrl(videoUrl)) {
      console.warn('tiktok short link did not lead to a video');
      throw TIKTOK_UNREADABLE;
    }
  }
  return canonicalTikTokUrl(videoUrl);
}

/**
 * The text a TikTok video was posted with: TikTok's caption lookup first, then
 * the description on the video page. Undefined when neither is available.
 */
async function tiktokCaption(videoUrl: string): Promise<{ caption: string; author?: string } | undefined> {
  const oembed = await tiktokOembed(videoUrl);
  if (oembed) return oembed;
  try {
    const page = await fetchPublicPage(videoUrl);
    const description = tiktokDescriptionFromHtml(page.html);
    if (description) return { caption: description };
    console.warn('tiktok page: no description found');
  } catch (error) {
    console.warn('tiktok page failed:', error instanceof HttpError ? error.code : String(error));
  }
  return undefined;
}

/** Reads a response body up to a byte limit. */
async function readLimited(response: Response, limit: number): Promise<string> {
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(Math.min(size, limit));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk.subarray(0, bytes.length - offset), offset);
    offset += chunk.byteLength;
    if (offset >= bytes.length) break;
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Best effort: opens the video page (keeping TikTok's cookies), finds the video
 * file and starts downloading it. TikTok often refuses requests from servers,
 * so callers must handle failure.
 */
async function fetchTikTokVideo(videoUrl: string): Promise<{ body: ReadableStream<Uint8Array>; size: number; mimeType: string }> {
  const cookies = new Map<string, string>();
  const remember = (response: Response) => {
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const [name, ...value] = pair.split('=');
      if (name) cookies.set(name.trim(), value.join('=').trim());
    }
  };
  const cookieHeader = () => [...cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  const timed = async (url: string, headers: Record<string, string>) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      return await fetch(url, { redirect: 'manual', signal: controller.signal, headers });
    } finally {
      clearTimeout(timer);
    }
  };

  // 1. The video page (following redirects by hand so every hop is checked).
  let url = videoUrl;
  let page: Response | undefined;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isPublicHttpUrl(url)) throw new Error('page redirect not allowed');
    const response = await timed(url, { 'User-Agent': USER_AGENT, Accept: 'text/html', Cookie: cookieHeader() });
    remember(response);
    const location = response.status >= 300 && response.status < 400 ? response.headers.get('location') : null;
    if (!location) {
      page = response;
      break;
    }
    await response.body?.cancel();
    url = new URL(location, url).toString();
  }
  if (!page?.ok) {
    await page?.body?.cancel();
    throw new Error(`page HTTP ${page?.status}`);
  }
  const fileUrl = tiktokVideoUrlFromHtml(await readLimited(page, MAX_PAGE_BYTES));
  if (!fileUrl) throw new Error('no video address on the page');

  // 2. The video file itself.
  url = fileUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isPublicHttpUrl(url)) throw new Error('video redirect not allowed');
    const response = await timed(url, {
      'User-Agent': USER_AGENT,
      Referer: 'https://www.tiktok.com/',
      Cookie: cookieHeader(),
    });
    const location = response.status >= 300 && response.status < 400 ? response.headers.get('location') : null;
    if (location) {
      await response.body?.cancel();
      url = new URL(location, url).toString();
      continue;
    }
    const size = Number(response.headers.get('content-length') ?? 0);
    const mimeType = (response.headers.get('content-type') ?? '').split(';')[0].trim();
    if (!response.ok || !response.body || !mimeType.startsWith('video/') || !size || size > MAX_VIDEO_BYTES) {
      await response.body?.cancel();
      throw new Error(`video HTTP ${response.status} ${mimeType} ${size}`);
    }
    return { body: response.body, size, mimeType: mimeType === 'video/quicktime' ? mimeType : 'video/mp4' };
  }
  throw new Error('too many video redirects');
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
      const started = Date.now();
      const videoUrl = await resolveTikTokUrl(url);
      const posted = await tiktokCaption(videoUrl);
      if (posted) {
        const ai = await extractRecipeWithAi({
          hint: `This is the caption of a TikTok recipe video${posted.author ? ` by ${posted.author}` : ''}. Extract the recipe it describes. Captions are often brief: use low confidence for anything not stated.`,
          text: posted.caption,
        });
        if (ai.isRecipe) return json({ draft: aiDraftToRecipe(ai, videoUrl), method: 'caption' });
      }

      // The caption doesn't have it: the recipe is probably said or shown in the video.
      if (videoAiConfigured() && Date.now() - started < VIDEO_ATTEMPT_DEADLINE_MS) {
        try {
          const video = await fetchTikTokVideo(videoUrl);
          const ai = await extractRecipeFromVideo({ ...video, caption: posted?.caption });
          if (ai.isRecipe) return json({ draft: aiDraftToRecipe(ai, videoUrl), method: 'video' });
        } catch (error) {
          console.warn('tiktok video failed:', error instanceof HttpError ? error.code : error instanceof Error ? error.message : String(error));
        }
      }
      if (!posted) throw TIKTOK_UNREADABLE;
      throw new HttpError(
        422,
        'tiktok_no_recipe',
        'We couldn’t find the recipe in this TikTok. Save the video to your phone and use “From a video”, or paste the recipe text.'
      );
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
