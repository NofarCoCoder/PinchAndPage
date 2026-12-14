import type { Recipe } from '@/shared/types';
import { bookOrder, dishPhoto, tileLook } from '../utils/recipePages';

const recipe = (id: string, day: number, extra: Partial<Recipe> = {}): Recipe => ({
  id,
  bookId: 'b1',
  title: `Recipe ${id}`,
  ingredients: [],
  instructions: '',
  tags: [],
  sourceType: 'manual',
  isFavorite: false,
  createdAt: new Date(2026, 10, day),
  updatedAt: new Date(2026, 10, day),
  ...extra,
});

describe('recipe pages', () => {
  it('puts the first recipe added on page 1, also for cached text dates', () => {
    const cached = { ...recipe('c', 3), createdAt: '2026-11-02T00:00:00Z' as unknown as Date };
    expect(bookOrder([recipe('a', 5), recipe('b', 1), cached]).map((r) => r.id)).toEqual(['b', 'c', 'a']);
  });

  it('uses the first photo, not a video', () => {
    expect(dishPhoto({ mediaUrls: ['u/clip.mp4', 'u/plate.jpg'] })).toBe('u/plate.jpg');
    expect(dishPhoto({ mediaUrls: [] })).toBeUndefined();
  });

  it('shows a chosen color over the photo, the photo over a stable color', () => {
    const withPhoto = recipe('p', 1, { mediaUrls: ['u/plate.jpg'] });
    expect(tileLook(withPhoto).photo).toBe('u/plate.jpg');
    expect(tileLook({ ...withPhoto, tileColor: '#234A3A' })).toEqual({ photo: undefined, color: '#234A3A', ink: 'light' });
    expect(tileLook(recipe('x', 1)).color).toBe(tileLook(recipe('x', 1)).color);
    expect(tileLook(recipe('x', 1, { tileColor: '#EFE5D0' })).ink).toBe('dark');
  });
});

describe('text direction of what people wrote', () => {
  // Imported here so the Text component's helper is covered without rendering.
  const { textDirection } = jest.requireActual('../../../components/ui/Text') as typeof import('../../../components/ui/Text');
  it('follows the first letter', () => {
    expect(textDirection('2 cups flour')).toBe('ltr');
    expect(textDirection('2 כוסות קמח')).toBe('rtl');
    expect(textDirection('200 g')).toBe('ltr');
    expect(textDirection('½ – 1')).toBeUndefined();
  });
});

describe('bookmarkedPage', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { bookmarkedPage } = require('../utils/recipePages');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readBookmark } = require('../services/bookService');
  const recipe = (id: string, day: number) => ({ id, bookId: 'b', title: id, createdAt: new Date(2026, 0, day) });
  const recipes = [recipe('late', 3), recipe('early', 1), recipe('middle', 2)];

  it('finds the page in book order (the first recipe added is page 1)', () => {
    expect(bookmarkedPage(recipes, { recipeId: 'middle' })).toBe(2);
  });
  it('has no page when there is no ribbon or its recipe was deleted', () => {
    expect(bookmarkedPage(recipes, undefined)).toBeNull();
    expect(bookmarkedPage(recipes, { recipeId: 'gone' })).toBeNull();
  });
  it('reads only bookmarks in a known shape', () => {
    expect(readBookmark({ recipeId: 'r1', color: '#A23B3B' })).toEqual({ recipeId: 'r1', color: '#A23B3B' });
    expect(readBookmark({ recipeId: 'r1', color: 'red' })).toBeUndefined();
    expect(readBookmark(null)).toBeUndefined();
  });
});
