import {
  BUILTIN_TAGS,
  isBuiltInTag,
  normalizeTags,
  parseMinutes,
  sortTags,
  timeTagFor,
} from '../tags/recipeTags';
import {
  BUILTIN_TAG_KEYS,
  extractJsonLdRecipe,
  minutesInText,
  normalizeDraft,
} from '../../../../supabase/functions/_shared/recipe-parse';
import en from '@/i18n/locales/en';
import he from '@/i18n/locales/he';

describe('built-in tags', () => {
  it('match between the app and the import functions', () => {
    expect([...BUILTIN_TAGS].sort()).toEqual([...BUILTIN_TAG_KEYS].sort());
  });

  it('all have English and Hebrew names', () => {
    for (const tag of BUILTIN_TAGS) {
      expect((en.tags.items as Record<string, string>)[tag]).toBeTruthy();
      expect((he.tags.items as Record<string, string>)[tag]).toBeTruthy();
    }
  });

  it('tell built-in keys from the person’s own tags', () => {
    expect(isBuiltInTag('gluten-free')).toBe(true);
    expect(isBuiltInTag('שבת')).toBe(false);
  });
});

describe('normalizeTags', () => {
  it('trims, drops blanks and case-insensitive duplicates, and caps length/count', () => {
    expect(normalizeTags(['  Shabbat ', 'shabbat', '', 'vegan'])).toEqual(['Shabbat', 'vegan']);
    expect(normalizeTags(['x'.repeat(40)])[0]).toHaveLength(30);
    expect(normalizeTags(Array.from({ length: 30 }, (_, i) => `t${i}`))).toHaveLength(20);
  });

  it('sorts built-in tags first in catalogue order', () => {
    expect(sortTags(['Mine', 'no-oven', 'gluten-free'])).toEqual(['gluten-free', 'no-oven', 'Mine']);
  });
});

describe('time tags', () => {
  it('reads common time formats, including Hebrew', () => {
    expect(parseMinutes('45 min')).toBe(45);
    expect(parseMinutes('1 hr 10 min')).toBe(70);
    expect(parseMinutes('10 דקות')).toBe(10);
    expect(parseMinutes('חצי שעה')).toBe(30);
    expect(parseMinutes('soon')).toBeUndefined();
    expect(minutesInText('1 hr 30 min')).toBe(90);
    expect(minutesInText('PT25M')).toBe(25);
  });

  it('picks the matching time tag', () => {
    expect(timeTagFor(8)).toBe('ready-10');
    expect(timeTagFor(25)).toBe('ready-30');
    expect(timeTagFor(60)).toBe('ready-60');
    expect(timeTagFor(90)).toBeUndefined();
  });
});

describe('import tag suggestions', () => {
  it('keeps only built-in keys and adds the time tag', () => {
    const draft = normalizeDraft({
      title: 'Salad',
      ingredients: ['lettuce'],
      instructions: 'Toss.',
      prepTime: '10 min',
      tags: ['vegan', 'made-up', 'vegan'],
    });
    expect(draft.tags).toEqual(['vegan', 'ready-10']);
  });

  it('reads diets and keywords from recipe-site data', () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      '@type': 'Recipe',
      name: 'Almond Cookies',
      recipeIngredient: ['almond flour', 'honey'],
      recipeInstructions: 'Mix and bake.',
      totalTime: 'PT25M',
      suitableForDiet: 'https://schema.org/GlutenFreeDiet',
      keywords: 'dairy free, parve, cookies',
    })}</script>`;
    expect(extractJsonLdRecipe(html)?.tags).toEqual(['gluten-free', 'dairy-free', 'parve', 'ready-30']);
  });
});
