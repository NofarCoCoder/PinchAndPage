import type { Recipe } from '@/shared/types';

/** Lower-cases and strips accents so "Creme" finds "Crème". */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Searches recipes already on the device (used offline). Matches titles and
 * ingredients like the server does; title matches come first.
 */
export function searchRecipesLocally(recipes: Recipe[], query: string, limit = 50): Recipe[] {
  const needle = normalizeForSearch(query);
  if (!needle) return [];

  const seen = new Set<string>();
  const titleHits: Recipe[] = [];
  const ingredientHits: Recipe[] = [];
  for (const recipe of recipes) {
    if (seen.has(recipe.id)) continue;
    seen.add(recipe.id);
    if (normalizeForSearch(recipe.title).includes(needle)) titleHits.push(recipe);
    else if (recipe.ingredients.some((line) => normalizeForSearch(line).includes(needle))) {
      ingredientHits.push(recipe);
    }
  }
  return [...titleHits, ...ingredientHits].slice(0, limit);
}

/** Which ingredient line matched, to show under a result ("…2 cups basil…"). */
export function matchingIngredient(recipe: Recipe, query: string): string | undefined {
  const needle = normalizeForSearch(query);
  if (!needle || normalizeForSearch(recipe.title).includes(needle)) return undefined;
  return recipe.ingredients.find((line) => normalizeForSearch(line).includes(needle));
}
