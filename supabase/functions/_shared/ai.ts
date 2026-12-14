// Picks the AI provider from the function secrets: Gemini (GEMINI_API_KEY) first,
// then OpenAI (OPENAI_API_KEY). The keys never leave the server.
import { HttpError } from './http.ts';
import type { AiDraft, AiInput } from './ai-common.ts';
import { deleteGeminiFile, extractWithGemini, uploadGeminiFile } from './gemini.ts';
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

/** Video reading needs Gemini (it watches the video and listens to the sound). */
export function videoAiConfigured(): boolean {
  return Boolean(Deno.env.get('GEMINI_API_KEY'));
}

/**
 * Reads a recipe from a video: what is said, what is written on screen, and an
 * optional caption. The video is uploaded to Gemini only for this call and
 * deleted right after.
 */
export async function extractRecipeFromVideo(input: {
  body: BodyInit;
  size: number;
  mimeType: string;
  caption?: string;
}): Promise<AiDraft> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    throw new HttpError(503, 'ai_not_configured', 'Reading videos needs the Gemini key. Please add the recipe manually for now.');
  }
  const file = await uploadGeminiFile(apiKey, input.body, input.size, input.mimeType, 'recipe-video');
  try {
    return await extractWithGemini(apiKey, {
      hint: [
        'This video shows someone making a recipe. Watch it and listen to it.',
        'Take the recipe from what is said out loud, from text shown on screen, and from the caption if there is one.',
        'Write amounts exactly as said or shown; when an amount is not given, write the ingredient without one and set ingredients confidence to "low".',
        'Write the method as short steps, in the order they happen in the video.',
        input.caption ? `Caption: ${input.caption}` : '',
      ]
        .filter(Boolean)
        .join(' '),
      files: [{ mimeType: file.mimeType, uri: file.uri }],
    });
  } finally {
    await deleteGeminiFile(apiKey, file.name);
  }
}
