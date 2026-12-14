import { recipeDirection, recipeToHtml } from '../print/recipeHtml';

const labels = { ingredients: 'Ingredients', method: 'Method' };

describe('the printable recipe page', () => {
  it('is right-to-left for a Hebrew recipe and left-to-right for an English one', () => {
    expect(recipeDirection({ title: 'שקשוקה', ingredients: ['4 ביצים'], instructions: 'מבשלים' })).toBe('rtl');
    expect(recipeDirection({ title: 'Shakshuka', ingredients: ['4 eggs'], instructions: 'Simmer' })).toBe('ltr');
    const html = recipeToHtml({ title: 'שקשוקה', ingredients: ['4 ביצים'], instructions: 'מבשלים' }, { labels });
    expect(html).toContain('<html lang="he" dir="rtl">');
  });

  it('lists ingredients and numbered steps without the numbers people typed', () => {
    const html = recipeToHtml(
      { title: 'Shakshuka', ingredients: ['4 eggs', ' ', '1 can tomatoes'], instructions: '1. Simmer the tomatoes.\n2) Crack the eggs.\n\n- Cover.' },
      { labels: { ...labels, from: "From Grandma's Kitchen", meta: '25 min, Easy', tags: ['Vegetarian'] } }
    );
    expect(html.match(/<li class="ingredient">/g)).toHaveLength(2);
    expect(html).toContain('<li><span>Simmer the tomatoes.</span></li>');
    expect(html).toContain('<li><span>Crack the eggs.</span></li>');
    expect(html).toContain('<li><span>Cover.</span></li>');
    expect(html).toContain('From Grandma&#39;s Kitchen'.replace('&#39;', "'"));
    expect(html).toContain('25 min, Easy');
    expect(html).toContain('<span class="tag">Vegetarian</span>');
  });

  it('escapes what people typed', () => {
    const html = recipeToHtml({ title: '<b>Pie</b> & "cream"', ingredients: ['<script>'], instructions: '' }, { labels });
    expect(html).toContain('&lt;b&gt;Pie&lt;/b&gt; &amp; &quot;cream&quot;');
    expect(html).not.toContain('<script>');
  });

  it('includes the photo only when there is one', () => {
    expect(recipeToHtml({ title: 'A', ingredients: [], instructions: '' }, { labels })).not.toContain('<img');
    expect(recipeToHtml({ title: 'A', ingredients: [], instructions: '' }, { labels, photo: 'data:image/png;base64,xx' })).toContain(
      'src="data:image/png;base64,xx"'
    );
  });
});

describe('PDF file names', () => {
  // Required lazily: the module pulls in React Native and Supabase.
  jest.mock('@/lib/supabase', () => ({ parseStorageUrl: () => null, resolveMediaUrl: async (u: string) => u }));
  jest.mock('@/features/media', () => ({ isVideoUrl: () => false }));
  const { pdfFileName } = jest.requireActual('../print/printRecipe') as typeof import('../print/printRecipe');
  it('uses the recipe title, without characters files cannot have', () => {
    expect(pdfFileName('Shakshuka')).toBe('Shakshuka.pdf');
    expect(pdfFileName('Mom/Dad: "best" pie?')).toBe('Mom Dad best pie.pdf');
    expect(pdfFileName('   ')).toBe('Recipe.pdf');
    expect(pdfFileName('עוגת גבינה')).toBe('עוגת גבינה.pdf');
  });
});
