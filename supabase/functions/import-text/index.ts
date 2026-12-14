// import-text: splits a pasted recipe (any language) into title, ingredients and method.
// AI does the splitting when it's available; if it isn't, or it fails, the text is
// split by its headings ("Ingredients", "Method", "מצרכים", "אופן ההכנה", …).
// Nothing is saved here: the app shows the draft for review first.
import { adminClient, consumeImportQuota, requireUser } from '../_shared/auth.ts';
import { aiConfigured, extractRecipeWithAi } from '../_shared/ai.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';
import { normalizeDraft, splitRecipeText, type RecipeDraft } from '../_shared/recipe-parse.ts';

const MIN_CHARS = 20;
const MAX_CHARS = 20_000;
// Shares the link-import allowance (same cost profile: one AI call on text).
const RATE_LIMIT = { perHour: 20, perDay: 100 };

function hasContent(draft: RecipeDraft): boolean {
  return draft.ingredients.length > 0 || Boolean(draft.instructions);
}

function splitWithoutAi(text: string): RecipeDraft {
  return normalizeDraft({
    ...splitRecipeText(text),
    confidence: { title: 'medium', ingredients: 'medium', instructions: 'medium' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);

  try {
    const admin = adminClient();
    const user = await requireUser(req, admin);
    const body = await readJson<{ text?: unknown }>(req);
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (text.length < MIN_CHARS) {
      throw new HttpError(400, 'text_too_short', 'Paste the whole recipe: its ingredients and how to make it.');
    }
    if (text.length > MAX_CHARS) {
      throw new HttpError(413, 'text_too_long', 'That text is too long for one recipe. Paste just one recipe.');
    }

    await consumeImportQuota(admin, user.id, 'link', RATE_LIMIT);

    if (aiConfigured()) {
      try {
        const ai = await extractRecipeWithAi({
          hint:
            'This is the full text of a recipe that the user pasted. Split it into title, ingredients (one per line, with amounts) and method steps. Keep the original language and wording; do not invent anything.',
          text,
        });
        if (ai.isRecipe) {
          const draft = normalizeDraft({
            ...ai,
            prepTime: ai.prepTime ?? undefined,
            difficulty: ai.difficulty ?? undefined,
          });
          if (hasContent(draft)) return json({ draft, method: 'ai' });
        }
      } catch (error) {
        // AI busy or unavailable: fall through to splitting by headings.
        console.warn('import-text: AI failed, splitting by headings:', error instanceof HttpError ? error.code : String(error));
      }
    }

    const draft = splitWithoutAi(text);
    if (!hasContent(draft)) {
      throw new HttpError(422, 'not_a_recipe', 'We couldn’t find ingredients or steps in that text.');
    }
    return json({ draft, method: 'structured' });
  } catch (error) {
    return errorResponse(error);
  }
});
