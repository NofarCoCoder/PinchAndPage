// Google Gemini (Gemini API, generateContent) with structured JSON output.
// Key: GEMINI_API_KEY secret. GEMINI_MODEL may hold one model or a comma-separated
// list; models are tried in order, moving on when one is busy, slow or unavailable
// (free-tier traffic is the first to be turned away when demand spikes).
import { HttpError } from './http.ts';
import {
  type AiDraft,
  type AiInput,
  fetchWithTimeout,
  parseAiJson,
  providerError,
  recipeJsonSchema,
  SYSTEM_PROMPT,
} from './ai-common.ts';

export const DEFAULT_GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'];
/** Per-model wait, and the overall budget (Edge Functions stop at 150 s). */
const ATTEMPT_TIMEOUT_MS = 45_000;
const TOTAL_BUDGET_MS = 115_000;
/** Answers that mean "try another model" rather than "this request is wrong". */
const RETRYABLE_STATUS = new Set([404, 429, 500, 502, 503, 504]);

type Part =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } }
  | { fileData: { mimeType: string; fileUri: string } };

export function geminiModels(override?: string[]): string[] {
  if (override?.length) return override;
  const configured = (Deno.env.get('GEMINI_MODEL') ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  return configured.length ? configured : DEFAULT_GEMINI_MODELS;
}

export async function extractWithGemini(apiKey: string, input: AiInput): Promise<AiDraft> {
  const parts: Part[] = [{ text: input.hint }];
  if (input.text) parts.push({ text: input.text });
  for (const image of input.images ?? []) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.base64 } });
  }
  for (const file of input.files ?? []) {
    parts.push({ fileData: { mimeType: file.mimeType, fileUri: file.uri } });
  }
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: recipeJsonSchema } },
    },
  });

  const started = Date.now();
  let lastError: HttpError = new HttpError(503, 'ai_busy', 'The recipe reader is busy right now. Please try again in a minute.');
  for (const model of geminiModels(input.models)) {
    const remaining = TOTAL_BUDGET_MS - (Date.now() - started);
    if (remaining < 5_000) break;

    let response: Response;
    try {
      response = await fetchWithTimeout(
        'gemini',
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { method: 'POST', headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' }, body },
        Math.min(ATTEMPT_TIMEOUT_MS, remaining)
      );
    } catch (error) {
      lastError = error instanceof HttpError ? error : lastError;
      console.warn(`gemini ${model}: no answer in time, trying the next model`);
      continue;
    }
    if (!response.ok) {
      lastError = await providerError(`gemini ${model}`, response);
      if (RETRYABLE_STATUS.has(response.status)) continue;
      throw lastError;
    }

    const payload = await response.json();
    if (payload?.promptFeedback?.blockReason) {
      throw new HttpError(422, 'not_a_recipe', 'We could not find a recipe here.');
    }
    const candidate = payload?.candidates?.[0];
    if (candidate?.finishReason === 'SAFETY' || candidate?.finishReason === 'RECITATION') {
      throw new HttpError(422, 'not_a_recipe', 'We could not find a recipe here.');
    }
    // Skip any "thought" parts; the answer is the remaining text.
    const text = (candidate?.content?.parts ?? [])
      .filter((part: { text?: string; thought?: boolean }) => typeof part.text === 'string' && !part.thought)
      .map((part: { text: string }) => part.text)
      .join('');
    console.log(`gemini ${model}: answered in ${Date.now() - started} ms`);
    return parseAiJson(text);
  }
  throw lastError;
}

// ---------------------------------------------------------------------------
// Videos go through the Gemini Files API: upload, wait until processed, read, delete.

const FILES_API = 'https://generativelanguage.googleapis.com';
const PROCESSING_TIMEOUT_MS = 60_000;

export interface GeminiFile {
  name: string;
  uri: string;
  mimeType: string;
}

/** Streams a video to Gemini and waits until it is ready to be read. */
export async function uploadGeminiFile(
  apiKey: string,
  body: BodyInit,
  size: number,
  mimeType: string,
  displayName: string
): Promise<GeminiFile> {
  const start = await fetch(`${FILES_API}/upload/v1beta/files`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(size),
      'X-Goog-Upload-Header-Content-Type': mimeType,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: displayName } }),
  });
  const uploadUrl = start.headers.get('x-goog-upload-url');
  await start.body?.cancel();
  if (!start.ok || !uploadUrl) {
    console.error('gemini file upload start failed', start.status);
    throw new HttpError(502, 'ai_failed', 'We could not read this video right now. Please try again.');
  }

  const upload = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Length': String(size),
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body,
    // Needed to stream a request body in Deno.
    ...({ duplex: 'half' } as Record<string, unknown>),
  });
  if (!upload.ok) {
    console.error('gemini file upload failed', upload.status, (await upload.text()).slice(0, 300));
    throw new HttpError(502, 'ai_failed', 'We could not read this video right now. Please try again.');
  }
  let file = (await upload.json())?.file as { name: string; uri: string; mimeType?: string; state?: string };

  const started = Date.now();
  while (file?.state === 'PROCESSING') {
    if (Date.now() - started > PROCESSING_TIMEOUT_MS) {
      await deleteGeminiFile(apiKey, file.name);
      throw new HttpError(504, 'ai_timeout', 'Reading this video took too long. Try a shorter video.');
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const check = await fetch(`${FILES_API}/v1beta/${file.name}`, { headers: { 'x-goog-api-key': apiKey } });
    if (!check.ok) break;
    file = await check.json();
  }
  if (!file?.uri || file.state === 'FAILED') {
    if (file?.name) await deleteGeminiFile(apiKey, file.name);
    throw new HttpError(422, 'video_unreadable', 'We couldn’t open that video. Try another one.');
  }
  return { name: file.name, uri: file.uri, mimeType: file.mimeType ?? mimeType };
}

export async function deleteGeminiFile(apiKey: string, name: string): Promise<void> {
  try {
    const response = await fetch(`${FILES_API}/v1beta/${name}`, { method: 'DELETE', headers: { 'x-goog-api-key': apiKey } });
    await response.body?.cancel();
  } catch {
    // Gemini deletes uploaded files by itself after 48 hours.
  }
}
