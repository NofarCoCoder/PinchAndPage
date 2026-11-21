import { confidenceHints } from '../services/importDraftStore';
import { findSharedUrl, looksLikeLink } from '../utils/sharedUrl';
import { RecipeDraftSchema } from '@/shared/types';

describe('shared links', () => {
  it('prefers the explicit web URL', () => {
    expect(findSharedUrl('https://a.com/x', 'see https://b.com')).toBe('https://a.com/x');
  });
  it('finds a link inside shared text and trims punctuation', () => {
    expect(findSharedUrl(null, 'Try this! https://vm.tiktok.com/abc/).')).toBe('https://vm.tiktok.com/abc/');
    expect(findSharedUrl(undefined, 'no link here')).toBeUndefined();
  });
  it('only offers to paste a single link', () => {
    expect(looksLikeLink(' https://example.com/recipe ')).toBe(true);
    expect(looksLikeLink('look https://example.com')).toBe(false);
    expect(looksLikeLink(null)).toBe(false);
  });
});

describe('confidence hints', () => {
  it('flags low and medium confidence fields', () => {
    const hints = confidenceHints({
      title: 'Soup',
      ingredients: ['water'],
      instructions: 'Boil.',
      confidence: { title: 'high', ingredients: 'low', instructions: 'medium' },
    });
    expect(hints.title).toBeUndefined();
    expect(hints.ingredients).toMatch(/hard to read/);
    expect(hints.instructions).toMatch(/quick look/);
  });
  it('asks for missing parts', () => {
    const hints = confidenceHints({ title: '', ingredients: [], instructions: '' });
    expect(Object.keys(hints).sort()).toEqual(['ingredients', 'instructions', 'title']);
  });
});

describe('RecipeDraftSchema', () => {
  it('accepts the import extras and rejects unknown confidence levels', () => {
    const base = { title: 'T', ingredients: [], instructions: '' };
    expect(RecipeDraftSchema.safeParse({ ...base, sourceType: 'link', confidence: { title: 'low' } }).success).toBe(true);
    expect(RecipeDraftSchema.safeParse({ ...base, confidence: { title: 'unsure' } }).success).toBe(false);
  });
});
