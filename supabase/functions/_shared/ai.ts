// Picks the AI provider from the function secrets: Gemini (GEMINI_API_KEY) first,
// then OpenAI (OPENAI_API_KEY). The keys never leave the server.
import { HttpError } from './http.ts';
import type { AiDraft, AiInput } from './ai-common.ts';
import { extractWithGemini } from './gemini.ts';
import { extractWithOpenAi } from './openai.ts';

export type { AiDraft, AiInput } from './ai-common.ts';

export function aiConfigured(): boolean {
  return Boolean(Deno.env.get('GEMINI_API_KEY') || Deno.env.get('OPENAI_API_KEY'));
}

export function extractRecipeWithAi(input: AiInput): Promise<AiDraft> {
  const gemini = Deno.env.get('GEMINI_API_KEY');
  if (gemini) return extractWithGemini(gemini, input);
  const openai = Deno.env.get('OPENAI_API_KEY');
  if (openai) return extractWithOpenAi(openai, input);
  throw new HttpError(503, 'ai_not_configured', 'Smart import is not set up yet. Please add the recipe manually for now.');
}
