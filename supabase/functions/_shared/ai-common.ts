// Pieces shared by every AI provider: the prompt, the output shape and parsing.
import { HttpError } from './http.ts';
import { BUILTIN_TAG_KEYS } from './recipe-parse.ts';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface AiDraft {
  isRecipe: boolean;
  title: string;
  ingredients: string[];
  instructions: string;
  prepTime: string | null;
  difficulty: string | null;
  tags: string[];
  confidence: Record<'title' | 'ingredients' | 'instructions' | 'prepTime', ConfidenceLevel>;
}

export interface AiInput {
  hint: string;
  text?: string;
  images?: { mimeType: string; base64: string }[];
  /** Files already uploaded to the provider (videos), by URI. */
  files?: { mimeType: string; uri: string }[];
  /** Overrides the provider's model list (used by tests). */
  models?: string[];
}

export const AI_TIMEOUT_MS = 90_000;

export const SYSTEM_PROMPT = [
  'You turn recipe sources into a structured recipe for a personal cookbook app.',
  'Copy quantities and wording faithfully; never invent ingredients or steps that are not in the source.',
  'Keep the original language of the recipe.',
  'Write one method step per line. Leave out ads, stories, comments and navigation text.',
  'Difficulty is "Easy", "Medium" or "Hard" when the source says so, otherwise null.',
  'Set confidence to "low" for any field you had to guess or could not read clearly (for example messy handwriting).',
  'Tags: pick only tags that are clearly true from the ingredients and method — gluten-free/dairy-free/egg-free/nut-free/sugar-free/vegan/vegetarian when no ingredient breaks them;',
  'meat/dairy/parve for the kosher category (meat or poultry = meat, milk/butter/cheese/cream = dairy, neither = parve; never meat and dairy together);',
  'no-oven when nothing is baked or roasted, no-mixer when no mixer or food processor is needed, no-cook when nothing is heated, one-pot, air-fryer;',
  'ready-10/ready-30/ready-60 from the total time; kid-friendly, make-ahead, freezer-friendly, holiday only when the source says so. When unsure, leave a tag out.',
  'If there is no recipe in the source, set isRecipe to false and leave the other fields empty.',
].join(' ');

const confidenceEnum = { type: 'string', enum: ['high', 'medium', 'low'] };

/** JSON Schema of AiDraft. Works for OpenAI strict mode and Gemini structured output. */
export const recipeJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['isRecipe', 'title', 'ingredients', 'instructions', 'prepTime', 'difficulty', 'tags', 'confidence'],
  properties: {
    isRecipe: { type: 'boolean', description: 'False when the content does not contain a recipe.' },
    title: { type: 'string' },
    ingredients: { type: 'array', items: { type: 'string' }, description: 'One ingredient per item, with quantity.' },
    instructions: { type: 'string', description: 'Method steps, one step per line, without numbering.' },
    prepTime: { type: ['string', 'null'], description: 'Total time, e.g. "45 min", or null if unknown.' },
    difficulty: { type: ['string', 'null'], description: 'Easy, Medium or Hard, or null if not stated.' },
    tags: {
      type: 'array',
      items: { type: 'string', enum: [...BUILTIN_TAG_KEYS] },
      description: 'Built-in tags that clearly apply to this recipe.',
    },
    confidence: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'ingredients', 'instructions', 'prepTime'],
      properties: {
        title: confidenceEnum,
        ingredients: confidenceEnum,
        instructions: confidenceEnum,
        prepTime: confidenceEnum,
      },
    },
  },
};

export function parseAiJson(text: string | undefined | null): AiDraft {
  try {
    const parsed = JSON.parse(text ?? '') as AiDraft;
    if (typeof parsed?.isRecipe !== 'boolean') throw new Error('missing isRecipe');
    return parsed;
  } catch {
    throw new HttpError(502, 'ai_failed', 'We could not read this recipe right now. Please try again.');
  }
}

/** Shared handling for a provider's HTTP failure. */
export async function providerError(provider: string, response: Response): Promise<HttpError> {
  console.error(`${provider} error`, response.status, (await response.text()).slice(0, 500));
  if (response.status === 429 || response.status === 503) {
    return new HttpError(503, 'ai_busy', 'The recipe reader is busy right now. Please try again in a minute.');
  }
  return new HttpError(502, 'ai_failed', 'We could not read this recipe right now. Please try again.');
}

/** fetch with the AI timeout; a timeout or network failure becomes a friendly error. */
export async function fetchWithTimeout(
  provider: string,
  url: string,
  init: RequestInit,
  timeoutMs: number = AI_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    console.error(`${provider} request failed`, error);
    throw new HttpError(504, 'ai_timeout', 'Reading this recipe took too long. Please try again.');
  } finally {
    clearTimeout(timeout);
  }
}
