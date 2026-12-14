// Pasted-recipe splitting and TikTok helpers shared with the Edge Functions.
import {
  canonicalTikTokUrl,
  isTikTokShortUrl,
  splitRecipeText,
  tiktokDescriptionFromHtml,
  tiktokVideoUrlFromHtml,
} from '../../../../supabase/functions/_shared/recipe-parse';

describe('TikTok links', () => {
  it('recognises share links that redirect to the video', () => {
    expect(isTikTokShortUrl('https://vt.tiktok.com/ZSabc123/')).toBe(true);
    expect(isTikTokShortUrl('https://vm.tiktok.com/ZMabc/')).toBe(true);
    expect(isTikTokShortUrl('https://www.tiktok.com/t/ZTabc/')).toBe(true);
    expect(isTikTokShortUrl('https://www.tiktok.com/@chef/video/7312345678901234567')).toBe(false);
    expect(isTikTokShortUrl('https://example.com/t/abc')).toBe(false);
  });

  it('drops tracking parameters', () => {
    expect(canonicalTikTokUrl('https://www.tiktok.com/@chef/video/123?is_from_webapp=1&sender_device=pc#x')).toBe(
      'https://www.tiktok.com/@chef/video/123'
    );
  });

  it('reads the description from the video page', () => {
    const html = `<html><head><meta property="og:description" content="TikTok - Make Your Day"></head>
      <script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">{"itemStruct":{"desc":"Easy shakshuka \\ud83c\\udf73 4 eggs, 1 can tomatoes\\nSimmer 10 min"}}</script></html>`;
    expect(tiktokDescriptionFromHtml(html)).toBe('Easy shakshuka 🍳 4 eggs, 1 can tomatoes\nSimmer 10 min');
  });

  it('falls back to og:description and ignores TikTok’s generic text', () => {
    expect(tiktokDescriptionFromHtml('<meta property="og:description" content="Lemon cake: 2 eggs, 1 cup sugar">')).toBe(
      'Lemon cake: 2 eggs, 1 cup sugar'
    );
    expect(tiktokDescriptionFromHtml('<meta property="og:description" content="TikTok - Make Your Day">')).toBeUndefined();
  });
});

describe('tiktokVideoUrlFromHtml', () => {
  it('finds and unescapes the video file address', () => {
    const html = '<script>{"video":{"playAddr":"https:\\u002F\\u002Fv16-webapp.tiktok.com\\u002Fabc\\u002Fvideo.mp4?a=1&b=2","cover":"x"}}</script>';
    expect(tiktokVideoUrlFromHtml(html)).toBe('https://v16-webapp.tiktok.com/abc/video.mp4?a=1&b=2');
  });

  it('falls back to downloadAddr and ignores non-https values', () => {
    expect(tiktokVideoUrlFromHtml('{"playAddr":"","downloadAddr":"https://cdn.example/v.mp4"}')).toBe('https://cdn.example/v.mp4');
    expect(tiktokVideoUrlFromHtml('{"playAddr":"javascript:alert(1)//aaaa"}')).toBeUndefined();
    expect(tiktokVideoUrlFromHtml('<html>no video</html>')).toBeUndefined();
  });
});

describe('splitRecipeText', () => {
  it('splits an English recipe with headings, bullets and numbered steps', () => {
    const draft = splitRecipeText(`Banana Bread 🍌

Total time: 1 hr 10 min

Ingredients:
- 3 ripe bananas
- 2 cups flour
• 1 tsp baking soda

Instructions
1. Mash the bananas.
2) Mix in the flour and soda.
Step 3: Bake for 55 minutes.`);
    expect(draft.title).toBe('Banana Bread');
    expect(draft.ingredients).toEqual(['3 ripe bananas', '2 cups flour', '1 tsp baking soda']);
    expect(draft.instructions).toBe('Mash the bananas.\nMix in the flour and soda.\nBake for 55 minutes.');
    expect(draft.prepTime).toBe('70 min');
  });

  it('splits a Hebrew recipe', () => {
    const draft = splitRecipeText(`עוגת שוקולד
מצרכים:
2 ביצים
1 כוס סוכר
חצי כוס קקאו
אופן ההכנה:
מערבבים הכל.
אופים 30 דקות.`);
    expect(draft.title).toBe('עוגת שוקולד');
    expect(draft.ingredients).toEqual(['2 ביצים', '1 כוס סוכר', 'חצי כוס קקאו']);
    expect(draft.instructions).toBe('מערבבים הכל.\nאופים 30 דקות.');
    expect(draft.prepTime).toBeUndefined(); // a step's minutes aren't the recipe's total time
  });

  it('reads inline headings ("Ingredients: a, b")', () => {
    const draft = splitRecipeText('Pancakes\nIngredients: 1 egg, 1 cup milk, 1 cup flour\nMethod: Whisk and fry.');
    expect(draft.ingredients).toEqual(['1 egg', '1 cup milk', '1 cup flour']);
    expect(draft.instructions).toBe('Whisk and fry.');
  });

  it('guesses without headings: quantity lines are ingredients', () => {
    const draft = splitRecipeText('Quick Hummus\n1 can chickpeas\n2 tbsp tahini\nBlend everything until smooth and creamy.');
    expect(draft.title).toBe('Quick Hummus');
    expect(draft.ingredients).toEqual(['1 can chickpeas', '2 tbsp tahini']);
    expect(draft.instructions).toBe('Blend everything until smooth and creamy.');
  });
});
