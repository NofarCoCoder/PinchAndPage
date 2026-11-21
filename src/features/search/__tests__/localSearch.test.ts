import { matchingIngredient, normalizeForSearch, searchRecipesLocally } from '../utils/localSearch';
import type { Recipe } from '@/shared/types';

const recipe = (id: string, title: string, ingredients: string[]): Recipe =>
  ({ id, bookId: 'b1', title, ingredients, instructions: '', mediaUrls: [], isFavorite: false }) as unknown as Recipe;

const recipes = [
  recipe('1', 'Lemon Drizzle Cake', ['200g flour', '2 lemons']),
  recipe('2', 'Crème Brûlée', ['4 egg yolks', 'vanilla pod']),
  recipe('3', 'Roast Chicken', ['1 whole chicken', '1 lemon, halved']),
];

describe('local recipe search', () => {
  it('ignores case and accents', () => {
    expect(normalizeForSearch('  Crème BRÛLÉE ')).toBe('creme brulee');
    expect(searchRecipesLocally(recipes, 'creme').map((r) => r.id)).toEqual(['2']);
  });

  it('puts title matches before ingredient matches', () => {
    expect(searchRecipesLocally(recipes, 'lemon').map((r) => r.id)).toEqual(['1', '3']);
  });

  it('returns nothing for an empty query and removes duplicates', () => {
    expect(searchRecipesLocally(recipes, '   ')).toEqual([]);
    expect(searchRecipesLocally([...recipes, recipes[0]], 'cake')).toHaveLength(1);
  });

  it('shows the matching ingredient only when the title did not match', () => {
    expect(matchingIngredient(recipes[2], 'lemon')).toBe('1 lemon, halved');
    expect(matchingIngredient(recipes[0], 'lemon')).toBeUndefined();
  });
});
