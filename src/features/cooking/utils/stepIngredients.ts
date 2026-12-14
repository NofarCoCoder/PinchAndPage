/**
 * Which of a recipe's ingredients a step uses, so cooking mode can show just
 * those next to the step. Matching is by the ingredient's key words
 * ("2 cups all-purpose flour" → "flour") and works for English and Hebrew,
 * including Hebrew prefixes and plurals ("ביצים" in "מוסיפים את הביצים").
 */

const STOP_WORDS = new Set(
  [
    // amounts and units
    'cup', 'cups', 'tbsp', 'tbs', 'tsp', 'tablespoon', 'tablespoons', 'teaspoon', 'teaspoons', 'g', 'gr', 'gram',
    'grams', 'kg', 'ml', 'l', 'liter', 'litre', 'liters', 'oz', 'ounce', 'ounces', 'lb', 'lbs', 'pound', 'pounds',
    'pinch', 'dash', 'handful', 'can', 'cans', 'package', 'packages', 'pack', 'clove', 'cloves', 'slice', 'slices',
    'piece', 'pieces', 'stick', 'sticks', 'bunch', 'sprig', 'sprigs', 'jar', 'bottle',
    // describing words
    'large', 'small', 'medium', 'big', 'fresh', 'freshly', 'chopped', 'minced', 'diced', 'sliced', 'grated', 'ground',
    'finely', 'roughly', 'thinly', 'whole', 'ripe', 'melted', 'softened', 'cold', 'warm', 'hot', 'room',
    'temperature', 'peeled', 'beaten', 'packed', 'heaping', 'level', 'extra', 'virgin', 'optional', 'taste',
    'plus', 'more', 'about', 'approximately', 'divided', 'for', 'serving', 'garnish', 'and', 'or', 'of', 'the',
    'a', 'an', 'to', 'into', 'with', 'some', 'each', 'other', 'any', 'kind', 'cut', 'pieces',
    // Hebrew amounts, units and describing words
    'כוס', 'כוסות', 'כף', 'כפות', 'כפית', 'כפיות', 'גרם', 'גר', 'קג', 'קילו', 'מל', 'ליטר', 'קורט', 'חצי', 'רבע',
    'שליש', 'יחידה', 'יחידות', 'חבילה', 'חבילות', 'קופסה', 'קופסת', 'שן', 'שיני', 'פרוסה', 'פרוסות', 'צרור',
    'גדול', 'גדולה', 'גדולים', 'גדולות', 'קטן', 'קטנה', 'קטנים', 'קטנות', 'בינוני', 'בינונית', 'בינוניים',
    'קצוץ', 'קצוצה', 'קצוצים', 'קצוצות', 'טרי', 'טרייה', 'טריים', 'טריות', 'מגורד', 'מגורדת', 'מומס', 'מומסת',
    'רכה', 'רך', 'לפי', 'הטעם', 'טעם', 'של', 'או', 'עם', 'בערך', 'כ', 'לקישוט', 'להגשה', 'נוסף', 'נוספת',
  ].map((word) => word.toLowerCase())
);
const HEBREW_PREFIX = /^[והבלמשכ]{1,3}(?=[א-ת]{3,})/;
const HEBREW_SUFFIX = /(ים|ות|ה|ת)$/;

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/["'״׳]/g, '')
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

function stem(word: string): string {
  if (/[א-ת]/.test(word)) {
    const stemmed = word.replace(HEBREW_SUFFIX, '');
    return stemmed.length >= 2 ? stemmed : word;
  }
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(ch|sh|s|x|o)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

/** The words that name an ingredient, stemmed ("2 large eggs" → ["egg"]). */
export function ingredientKeywords(ingredient: string): string[] {
  const keywords = words(ingredient)
    .filter((word) => !STOP_WORDS.has(word) && word.length >= 2)
    .map(stem)
    .filter((word) => word.length >= 2);
  return [...new Set(keywords)];
}

function stepStems(step: string): Set<string> {
  const stems = new Set<string>();
  for (const word of words(step)) {
    stems.add(stem(word));
    if (/[א-ת]/.test(word)) {
      // Try the word with each possible prefix removed ("והביצים" → "ביצים" → "ביצ").
      let rest = word;
      for (let i = 0; i < 3 && HEBREW_PREFIX.test(rest); i += 1) {
        rest = rest.slice(1);
        stems.add(stem(rest));
      }
    }
  }
  return stems;
}

/** Indexes of the ingredients this step mentions, in recipe order. */
export function ingredientsForStep(step: string, ingredients: string[]): number[] {
  const stems = stepStems(step);
  const matches: number[] = [];
  ingredients.forEach((ingredient, index) => {
    const keywords = ingredientKeywords(ingredient);
    if (keywords.some((keyword) => keyword.length >= 3 && stems.has(keyword))) matches.push(index);
  });
  return matches;
}

/**
 * The step each ingredient belongs to, for the recipe editor: the step chosen
 * for it, otherwise the first step whose text mentions it (0 = none).
 * `chosen` is true when the person picked it.
 */
export function stepForEachIngredient(
  ingredients: string[],
  steps: string[],
  chosenSteps?: (number | null)[]
): { step: number; chosen: boolean }[] {
  const stems = steps.map(stepStems);
  return ingredients.map((ingredient, index) => {
    const chosen = chosenSteps?.[index];
    if (typeof chosen === 'number' && chosen <= steps.length) return { step: chosen, chosen: true };
    const keywords = ingredientKeywords(ingredient).filter((keyword) => keyword.length >= 3);
    const found = stems.findIndex((set) => keywords.some((keyword) => set.has(keyword)));
    return { step: found + 1, chosen: false };
  });
}

/**
 * Ingredients for one step in cooking mode (stepIndex is 0-based). Each
 * ingredient belongs to exactly one step, so it is never listed twice: the step
 * chosen in the editor, otherwise the first step whose text mentions it.
 */
export function ingredientsForStepWithChoices(
  stepIndex: number,
  steps: string[],
  ingredients: string[],
  chosenSteps?: (number | null)[]
): number[] {
  const owners = stepForEachIngredient(ingredients, steps, chosenSteps);
  return owners.map((owner, index) => (owner.step === stepIndex + 1 ? index : -1)).filter((index) => index >= 0);
}
