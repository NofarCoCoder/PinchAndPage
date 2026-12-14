import { RecipeFormSchema } from '../components/RecipeFormModal';
import { INGREDIENT_MAX_LENGTH } from '@/shared/types';

const form = (ingredients: string[]) =>
  RecipeFormSchema.safeParse({ title: 'Cake', ingredients, instructions: 'Bake.', tags: [] });

describe('ingredient length', () => {
  it('allows up to 80 characters per ingredient', () => {
    expect(INGREDIENT_MAX_LENGTH).toBe(80);
    expect(form(['x'.repeat(80)]).success).toBe(true);
  });

  it('asks to shorten a longer ingredient', () => {
    const result = form(['2 eggs', 'y'.repeat(81)]);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Keep each ingredient under 80 characters.');
    expect(result.error?.issues[0].path).toEqual(['ingredients', 1]);
  });
});
