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

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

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
