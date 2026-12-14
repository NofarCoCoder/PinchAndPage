import { mapDbRecipe } from '../services/recipeService';
import { RecipeFormSchema } from '../components/RecipeFormModal';

describe('mapDbRecipe', () => {
  it('maps a database row to the shared Recipe shape', () => {
    const recipe = mapDbRecipe({
      id: 'r1',
      book_id: 'b1',
      title: 'Shakshuka',
      ingredients: ['4 eggs', '1 can tomatoes'],
      instructions: 'Simmer sauce\nCrack eggs',
      prep_time: '25 min',
      difficulty: 'Easy',
      media_urls: ['https://x/a.jpg'],
      source_type: 'manual',
      source_url: null,
      is_favorite: true,
      created_at: '2026-11-01T10:00:00Z',
      updated_at: '2026-11-02T10:00:00Z',
    });

    expect(recipe).toMatchObject({
      id: 'r1',
      bookId: 'b1',
      ingredients: ['4 eggs', '1 can tomatoes'],
      prepTime: '25 min',
      difficulty: 'Easy',
      sourceType: 'manual',
      sourceUrl: undefined,
      isFavorite: true,
    });
    expect(recipe.createdAt.toISOString()).toBe('2026-11-01T10:00:00.000Z');
  });

  it('fills safe defaults for missing or malformed columns', () => {
    const recipe = mapDbRecipe({ id: 'r2', book_id: 'b1', title: 'Toast', ingredients: null });
    expect(recipe.ingredients).toEqual([]);
    expect(recipe.instructions).toBe('');
    expect(recipe.sourceType).toBe('manual');
    expect(recipe.isFavorite).toBe(false);
    expect(recipe.mediaUrls).toBeUndefined();
  });
});

describe('RecipeFormSchema', () => {
  const valid = {
    title: 'Grandma soup',
    ingredients: ['1 onion'],
    instructions: 'Cook it',
  };

  it('accepts a complete recipe', () => {
    expect(RecipeFormSchema.safeParse({ ...valid, difficulty: 'Hard', prepTime: '1 h' }).success).toBe(true);
  });

  it('gives readable messages for missing fields', () => {
    const result = RecipeFormSchema.safeParse({ title: '  ', ingredients: [], instructions: '' });
    expect(result.success).toBe(false);
    const messages = result.success ? [] : result.error.issues.map((issue) => issue.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        'Give this recipe a title.',
        'Add at least one ingredient.',
        'Add the method steps.',
      ])
    );
  });

  it('rejects an unknown difficulty and an over-long title', () => {
    expect(RecipeFormSchema.safeParse({ ...valid, difficulty: 'Extreme' }).success).toBe(false);
    expect(RecipeFormSchema.safeParse({ ...valid, title: 'x'.repeat(101) }).success).toBe(false);
  });
});

describe('safeSourceUrl', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { safeSourceUrl } = require('../services/recipeService');
  it('keeps normal web addresses', () => {
    expect(safeSourceUrl(' https://example.com/shakshuka ')).toBe('https://example.com/shakshuka');
  });
  it('drops anything that is not a web address, or is far too long', () => {
    expect(safeSourceUrl('javascript:alert(1)')).toBeNull();
    expect(safeSourceUrl('data:text/html,hi')).toBeNull();
    expect(safeSourceUrl(`https://example.com/${'a'.repeat(3000)}`)).toBeNull();
    expect(safeSourceUrl('')).toBeNull();
  });
});
