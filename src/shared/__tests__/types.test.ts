import { RecipeDraftSchema, RecipeSchema } from '../types';

describe('shared contract', () => {
  it('validates a RecipeDraft (the shape every import source returns)', () => {
    expect(
      RecipeDraftSchema.safeParse({ title: 'Hummus', ingredients: ['chickpeas'], instructions: 'Blend' }).success
    ).toBe(true);
    expect(RecipeDraftSchema.safeParse({ title: 'Hummus' }).success).toBe(false);
  });

  it('defaults isFavorite and dates on a Recipe', () => {
    const parsed = RecipeSchema.parse({
      id: 'r1',
      bookId: 'b1',
      title: 'Soup',
      ingredients: [],
      instructions: '',
      sourceType: 'manual',
    });
    expect(parsed.isFavorite).toBe(false);
    expect(parsed.createdAt).toBeInstanceOf(Date);
  });

  it('only allows the known import sources', () => {
    expect(
      RecipeSchema.safeParse({ id: 'r', bookId: 'b', title: 't', ingredients: [], instructions: '', sourceType: 'fax' })
        .success
    ).toBe(false);
  });
});
