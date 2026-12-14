// Tests the parsing shared with the import-link / import-photo Edge Functions.
import {
  cleanText,
  decodeEntities,
  extractJsonLdRecipe,
  extractMeta,
  findFirstUrl,
  formatIsoDuration,
  htmlToText,
  isPublicHttpUrl,
  isTikTokUrl,
  normalizeDraft,
} from '../../../../supabase/functions/_shared/recipe-parse';

const page = (jsonLd: unknown, extra = '') => `<!doctype html><html><head>
<meta property="og:title" content="Best Shakshuka &amp; Bread">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>${extra}
</head><body><nav>Home</nav><p>Story about my grandmother…</p></body></html>`;

describe('extractJsonLdRecipe', () => {
  it('reads a plain Recipe object with HowToStep instructions', () => {
    const draft = extractJsonLdRecipe(
      page({
        '@context': 'https://schema.org',
        '@type': 'Recipe',
        name: 'Shakshuka',
        recipeIngredient: ['4 eggs', '1 can crushed tomatoes', '4 eggs'],
        recipeInstructions: [
          { '@type': 'HowToStep', text: 'Simmer the tomatoes.' },
          { '@type': 'HowToStep', text: 'Crack in the eggs &amp; cover.' },
        ],
        prepTime: 'PT10M',
        cookTime: 'PT20M',
        image: ['https://example.com/a.jpg'],
      })
    );
    expect(draft).toEqual({
      title: 'Shakshuka',
      ingredients: ['4 eggs', '1 can crushed tomatoes'],
      instructions: 'Simmer the tomatoes.\nCrack in the eggs & cover.',
      prepTime: '30 min',
      imageUrl: 'https://example.com/a.jpg',
      tags: ['ready-30'],
    });
  });

  it('finds the recipe inside an @graph with an array @type and HowToSections', () => {
    const draft = extractJsonLdRecipe(
      page({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebSite', name: 'Food blog' },
          {
            '@type': ['Recipe', 'NewsArticle'],
            name: 'Lemon Cake',
            recipeIngredient: '200 g flour',
            totalTime: 'PT1H15M',
            recipeInstructions: [
              {
                '@type': 'HowToSection',
                name: 'Cake',
                itemListElement: [
                  { '@type': 'HowToStep', text: 'Mix.' },
                  { '@type': 'HowToStep', text: 'Bake.' },
                ],
              },
            ],
          },
        ],
      })
    );
    expect(draft?.title).toBe('Lemon Cake');
    expect(draft?.ingredients).toEqual(['200 g flour']);
    expect(draft?.instructions).toBe('Cake:\nMix.\nBake.');
    expect(draft?.prepTime).toBe('1 hr 15 min');
  });

  it('accepts instructions given as one HTML string', () => {
    const draft = extractJsonLdRecipe(
      page({ '@type': 'Recipe', name: 'Toast', recipeIngredient: ['bread'], recipeInstructions: '<p>Toast it.</p><p>Butter it.</p>' })
    );
    expect(draft?.instructions).toBe('Toast it.\nButter it.');
  });

  it('skips broken JSON-LD blocks and keeps looking', () => {
    const html = `<script type="application/ld+json">{ broken </script>${page({ '@type': 'Recipe', name: 'Soup', recipeIngredient: ['water'] })}`;
    expect(extractJsonLdRecipe(html)?.title).toBe('Soup');
  });

  it('returns undefined when there is no recipe', () => {
    expect(extractJsonLdRecipe(page({ '@type': 'Article', name: 'News' }))).toBeUndefined();
    expect(extractJsonLdRecipe('<html><body>No data</body></html>')).toBeUndefined();
  });
});

describe('text helpers', () => {
  it('decodes named and numeric entities', () => {
    expect(decodeEntities('1&frac12; cups &#8211; &#x2019;&amp;')).toBe('1½ cups – ’&');
    expect(cleanText('<b>Salt</b>&nbsp; &amp; pepper')).toBe('Salt & pepper');
  });

  it('turns a page into readable text without scripts and navigation', () => {
    const text = htmlToText('<nav>Menu</nav><script>alert(1)</script><h1>Soup</h1><p>Boil &amp; stir</p><footer>©</footer>');
    expect(text).toBe('Soup\nBoil & stir');
  });

  it('reads meta tags in either attribute order', () => {
    expect(extractMeta(page({}), 'og:title')).toBe('Best Shakshuka & Bread');
    expect(extractMeta('<meta content="Hi" name="description">', 'description')).toBe('Hi');
  });

  it('formats ISO 8601 durations', () => {
    expect(formatIsoDuration('PT45M')).toBe('45 min');
    expect(formatIsoDuration('PT2H')).toBe('2 hr');
    expect(formatIsoDuration('P1DT2H')).toBe('26 hr');
    expect(formatIsoDuration('PT0M')).toBeUndefined();
    expect(formatIsoDuration('45 minutes')).toBeUndefined();
  });
});

describe('normalizeDraft', () => {
  it('cleans, dedupes and caps fields and keeps valid confidence hints only', () => {
    const draft = normalizeDraft({
      title: '  Grandma’s   Soup  ',
      ingredients: ['• 1 onion', '1 onion', '', '- 2 carrots', 42],
      instructions: 'Chop.\n\n  Boil.  ',
      difficulty: 'easy',
      prepTime: '',
      sourceType: 'photo',
      sourceUrl: 'javascript:alert(1)',
      confidence: { title: 'high', ingredients: 'low', instructions: 'certain' },
    });
    expect(draft).toEqual({
      title: 'Grandma’s Soup',
      ingredients: ['1 onion', '2 carrots'],
      instructions: 'Chop.\nBoil.',
      difficulty: 'Easy',
      sourceType: 'photo',
      confidence: { title: 'high', ingredients: 'low' },
    });
  });

  it('limits the title to 100 characters', () => {
    expect(normalizeDraft({ title: 'x'.repeat(300) }).title).toHaveLength(100);
  });
});

describe('URL safety', () => {
  it.each([
    'https://www.allrecipes.com/recipe/1/soup/',
    'http://example.co.il/recipe',
    'https://www.tiktok.com/@chef/video/123',
  ])('allows public page %s', (url) => {
    expect(isPublicHttpUrl(url)).toBe(true);
  });

  it.each([
    'ftp://example.com/a',
    'http://localhost:3000',
    'http://127.0.0.1/admin',
    'http://10.0.0.5/',
    'http://192.168.1.1/',
    'http://172.20.1.1/',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]/',
    'https://user:pass@example.com/',
    'https://example.com:8443/',
    'http://intranet/',
    'not a url',
  ])('blocks %s', (url) => {
    expect(isPublicHttpUrl(url)).toBe(false);
  });

  it('recognises TikTok links and finds URLs in shared text', () => {
    expect(isTikTokUrl('https://vm.tiktok.com/ZM123/')).toBe(true);
    expect(isTikTokUrl('https://example.com/tiktok.com')).toBe(false);
    expect(findFirstUrl('Look at this! https://vm.tiktok.com/ZM123/.')).toBe('https://vm.tiktok.com/ZM123/');
    expect(findFirstUrl('no link here')).toBeUndefined();
  });
});
