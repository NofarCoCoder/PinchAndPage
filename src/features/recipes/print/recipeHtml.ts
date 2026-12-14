import type { Recipe } from '@/shared/types';

export interface RecipeHtmlLabels {
  ingredients: string;
  method: string;
  /** e.g. "From Grandma's Kitchen". */
  from?: string;
  /** e.g. "25 min, Easy". */
  meta?: string;
  /** Tag names already in the recipe's language. */
  tags?: string[];
}

export interface RecipeHtmlOptions {
  labels: RecipeHtmlLabels;
  /** A loadable image (data: URL or signed URL) of the dish. */
  photo?: string;
  /** Overrides the direction worked out from the recipe text. */
  direction?: 'rtl' | 'ltr';
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 'rtl' when the recipe is written in Hebrew (or Arabic), going by its title and ingredients. */
export function recipeDirection(recipe: Pick<Recipe, 'title' | 'ingredients' | 'instructions'>): 'rtl' | 'ltr' {
  const sample = [recipe.title, ...recipe.ingredients, recipe.instructions].join(' ');
  const hebrew = (sample.match(/[֐-׿؀-ۿ]/g) ?? []).length;
  const latin = (sample.match(/[A-Za-z]/g) ?? []).length;
  return hebrew > latin ? 'rtl' : 'ltr';
}

/** Splits instructions into steps: one per line, without list numbers people typed. */
function stepsOf(instructions: string): string[] {
  return instructions
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, '').trim())
    .filter(Boolean);
}

/**
 * A recipe as a printable A4 page: the cookbook's name, the title in serif
 * over a gold rule, time and difficulty, the dish photo, then ingredients
 * beside numbered steps. Right-to-left for Hebrew recipes. Used for printing
 * and for saving as PDF.
 */
export function recipeToHtml(recipe: Pick<Recipe, 'title' | 'ingredients' | 'instructions'>, options: RecipeHtmlOptions): string {
  const dir = options.direction ?? recipeDirection(recipe);
  const lang = dir === 'rtl' ? 'he' : 'en';
  const { labels } = options;
  const steps = stepsOf(recipe.instructions ?? '');
  const ingredients = recipe.ingredients.filter((line) => line.trim());

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(recipe.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@500;700&family=Assistant:wght@400;600&display=swap" rel="stylesheet">
<style>
  /* A generous white border on every page (the iPhone gets the same border from printRecipe). */
  @page { size: A4; margin: 23mm 19mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: 'Assistant', 'Arial Hebrew', Arial, sans-serif;
    color: #171A26;
    font-size: 11.5pt;
    line-height: 1.55;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .from { color: #686C78; font-size: 9.5pt; text-align: center; margin-bottom: 6mm; }
  h1 {
    font-family: 'Frank Ruhl Libre', 'Times New Roman', serif;
    font-weight: 500;
    font-size: 26pt;
    line-height: 1.15;
    text-align: center;
    margin: 0;
  }
  .rule { width: 18mm; height: 1.2pt; background: #C2A16B; margin: 4mm auto 3mm; }
  .meta { text-align: center; color: #686C78; font-size: 10pt; }
  .tags { text-align: center; margin-top: 2mm; }
  .tag {
    display: inline-block;
    border: 0.6pt solid #E1E1DC;
    border-radius: 99px;
    padding: 0.5mm 3mm;
    margin: 0.8mm;
    font-size: 8.5pt;
    color: #263B73;
  }
  .photo { margin: 7mm auto 0; text-align: center; }
  .photo img {
    max-width: 100%;
    max-height: 85mm;
    object-fit: cover;
    border: 0.8pt solid #C2A16B;
    padding: 1.2mm;
  }
  .columns { display: flex; gap: 10mm; margin-top: 8mm; align-items: flex-start; }
  .ingredients { flex: 0 0 36%; }
  .method { flex: 1; }
  h2 {
    font-family: 'Frank Ruhl Libre', 'Times New Roman', serif;
    font-weight: 500;
    font-size: 14pt;
    color: #263B73;
    margin: 0 0 2.5mm;
    padding-bottom: 1.5mm;
    border-bottom: 0.6pt solid #E1E1DC;
  }
  ul { list-style: none; margin: 0; padding: 0; }
  li.ingredient { padding: 1.2mm 0; border-bottom: 0.4pt dotted #E1E1DC; break-inside: avoid; }
  ol { margin: 0; padding: 0; list-style: none; counter-reset: step; }
  ol li { counter-increment: step; display: flex; gap: 3mm; margin-bottom: 3mm; break-inside: avoid; }
  ol li::before {
    content: counter(step);
    font-family: 'Frank Ruhl Libre', 'Times New Roman', serif;
    font-weight: 700;
    color: #C2A16B;
    min-width: 5mm;
  }
  .footer { margin-top: 10mm; text-align: center; color: #9a9ca4; font-size: 8.5pt; }
  @media screen { body { max-width: 190mm; margin: 12mm auto; padding: 0 6mm; } }
</style>
</head>
<body>
  ${labels.from ? `<div class="from">${escape(labels.from)}</div>` : ''}
  <h1>${escape(recipe.title)}</h1>
  <div class="rule"></div>
  ${labels.meta ? `<div class="meta">${escape(labels.meta)}</div>` : ''}
  ${labels.tags?.length ? `<div class="tags">${labels.tags.map((tag) => `<span class="tag">${escape(tag)}</span>`).join('')}</div>` : ''}
  ${options.photo ? `<div class="photo"><img src="${escape(options.photo)}" alt=""></div>` : ''}
  <div class="columns">
    ${
      ingredients.length
        ? `<section class="ingredients"><h2>${escape(labels.ingredients)}</h2><ul>${ingredients
            .map((line) => `<li class="ingredient">${escape(line)}</li>`)
            .join('')}</ul></section>`
        : ''
    }
    ${
      steps.length
        ? `<section class="method"><h2>${escape(labels.method)}</h2><ol>${steps
            .map((step) => `<li><span>${escape(step)}</span></li>`)
            .join('')}</ol></section>`
        : ''
    }
  </div>
  <div class="footer">Pinch &amp; Page</div>
</body>
</html>`;
}
