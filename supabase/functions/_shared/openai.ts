// OpenAI Chat Completions with Structured Outputs (used when OPENAI_API_KEY is set
// and GEMINI_API_KEY is not). Model can be changed with OPENAI_MODEL.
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

const DEFAULT_MODEL = 'gpt-6-luna';

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail: 'high' } };

export async function extractWithOpenAi(apiKey: string, input: AiInput): Promise<AiDraft> {
  const content: ContentPart[] = [{ type: 'text', text: input.hint }];
  if (input.text) content.push({ type: 'text', text: input.text });
  for (const image of input.images ?? []) {
    content.push({ type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.base64}`, detail: 'high' } });
  }

  const response = await fetchWithTimeout('openai', 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: Deno.env.get('OPENAI_MODEL') || DEFAULT_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'recipe_draft', strict: true, schema: recipeJsonSchema } },
    }),
  });
  if (!response.ok) throw await providerError('openai', response);

  const payload = await response.json();
  const message = payload?.choices?.[0]?.message;
  if (message?.refusal) throw new HttpError(422, 'not_a_recipe', 'We could not find a recipe here.');
  return parseAiJson(message?.content);
}
