/**
 * Unit conversions and ingredient swaps for cooking mode.
 *
 * Sources (looked up November 2026):
 * - Weights per cup: King Arthur Baking's ingredient weight chart (flour 120 g,
 *   butter 113 g per ½ cup, oils 198 g, confectioners' sugar 113 g), Smitten
 *   Kitchen's conversions (granulated sugar 198 g, brown sugar 190 g,
 *   cornstarch 128 g, coconut oil 224 g), America's Test Kitchen (cocoa 85 g),
 *   and Instacart's dairy chart (milk, cream, buttermilk, yogurt 227 g).
 * - Swaps: university extension substitution charts (NDSU, Utah State,
 *   Purdue), Farmers' Almanac, Brown Eyed Baker, CBC and VegNews vegan guides.
 *   They agree on: plant milks 1:1 for milk; ¾ cup oil per cup of (melted)
 *   butter; 1 tbsp ground flax + 3 tbsp water per egg; ¼ cup applesauce per
 *   egg; milk + 1 tbsp lemon juice per cup of buttermilk; ¾ cup milk + ⅓ cup
 *   butter per cup of heavy cream; yogurt 1:1 for sour cream; ¼ tsp baking
 *   soda + ⅝ tsp cream of tartar per tsp of baking powder.
 *
 * A cup here is 240 ml (the metric cup used in Israel); weights per cup come
 * from US charts (236.6 ml cups) and are converted through grams per ml.
 */

export type UnitKind = 'weight' | 'volume' | 'count';

interface UnitDef {
  kind: UnitKind;
  /** grams (weight) or millilitres (volume) per unit. */
  base: number;
  aliases: string[];
}

export const UNITS: Record<string, UnitDef> = {
  g: { kind: 'weight', base: 1, aliases: ['g', 'gr', 'gram', 'grams', 'גרם', "ג'", 'ג'] },
  kg: { kind: 'weight', base: 1000, aliases: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms', 'קג', 'ק"ג', 'קילו'] },
  oz: { kind: 'weight', base: 28.35, aliases: ['oz', 'ounce', 'ounces'] },
  lb: { kind: 'weight', base: 453.6, aliases: ['lb', 'lbs', 'pound', 'pounds'] },
  ml: { kind: 'volume', base: 1, aliases: ['ml', 'milliliter', 'milliliters', 'millilitre', 'מל', 'מ"ל'] },
  l: { kind: 'volume', base: 1000, aliases: ['l', 'liter', 'liters', 'litre', 'litres', 'ליטר', 'ליטרים'] },
  cup: { kind: 'volume', base: 240, aliases: ['cup', 'cups', 'c', 'כוס', 'כוסות'] },
  tbsp: { kind: 'volume', base: 15, aliases: ['tbsp', 'tbs', 'tablespoon', 'tablespoons', 'כף', 'כפות'] },
  tsp: { kind: 'volume', base: 5, aliases: ['tsp', 'teaspoon', 'teaspoons', 'כפית', 'כפיות'] },
};

const ALIAS_TO_UNIT = new Map<string, string>();
for (const [unit, def] of Object.entries(UNITS)) for (const alias of def.aliases) ALIAS_TO_UNIT.set(alias, unit);

/** "מ״ל", "מ\"ל" and "מל" are all millilitres: Hebrew ״ and ׳ marks are written as plain quotes. */
function unitKey(word: string): string {
  return word.toLowerCase().replace(/[״“”]/g, '"').replace(/[׳‘’`]/g, "'");
}

const US_CUP_ML = 236.6;

/** Grams per US cup for ingredients the charts agree on, matched by name (English and Hebrew). */
const DENSITIES: { match: RegExp; gramsPerCup: number }[] = [
  { match: /confectioners|powdered sugar|icing sugar|אבקת סוכר/i, gramsPerCup: 113 },
  { match: /brown sugar|סוכר חום/i, gramsPerCup: 190 },
  { match: /sugar|סוכר/i, gramsPerCup: 198 },
  { match: /cocoa|קקאו/i, gramsPerCup: 85 },
  { match: /corn ?starch|corn ?flour|קורנפלור/i, gramsPerCup: 128 },
  { match: /flour|קמח/i, gramsPerCup: 120 },
  { match: /coconut oil|שמן קוקוס/i, gramsPerCup: 224 },
  { match: /butter|margarine|חמאה|מרגרינה/i, gramsPerCup: 226 },
  { match: /\boil\b|שמן/i, gramsPerCup: 198 },
  { match: /honey|דבש/i, gramsPerCup: 336 },
  { match: /buttermilk|cream|yogh?urt|milk|רוויון|שמנת|יוגורט|חלב/i, gramsPerCup: 227 },
  { match: /water|מים/i, gramsPerCup: 236 },
];

export interface ParsedAmount {
  amount: number;
  unit?: string;
  /** The ingredient words after the amount and unit. */
  name: string;
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const HEBREW_AMOUNTS: [RegExp, number][] = [
  [/^כוס וחצי/, 1.5],
  [/^חצי/, 0.5],
  [/^רבע/, 0.25],
  [/^שליש/, 1 / 3],
];

function readNumber(text: string): { value: number; rest: string } | undefined {
  const mixed = /^(\d+)\s+(\d+)\/(\d+)/.exec(text);
  if (mixed) return { value: Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]), rest: text.slice(mixed[0].length) };
  const glyph = /^(\d+)?\s*([½¼¾⅓⅔⅛])/.exec(text);
  if (glyph) return { value: Number(glyph[1] ?? 0) + FRACTIONS[glyph[2]], rest: text.slice(glyph[0].length) };
  const fraction = /^(\d+)\/(\d+)/.exec(text);
  if (fraction) return { value: Number(fraction[1]) / Number(fraction[2]), rest: text.slice(fraction[0].length) };
  const decimal = /^(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?/.exec(text);
  if (decimal) return { value: parseFloat(decimal[1].replace(',', '.')), rest: text.slice(decimal[0].length) };
  for (const [pattern, value] of HEBREW_AMOUNTS) {
    const match = pattern.exec(text);
    // "כוס וחצי" already names its unit: leave "כוס" in the rest.
    if (match) return { value, rest: value === 1.5 ? `כוס${text.slice(match[0].length)}` : text.slice(match[0].length) };
  }
  return undefined;
}

/** "2 cups flour" → { amount: 2, unit: 'cup', name: 'flour' }; undefined without an amount. */
export function parseAmount(ingredient: string): ParsedAmount | undefined {
  const text = ingredient.trim();
  const number = readNumber(text);
  if (!number || !(number.value > 0)) return undefined;
  const rest = number.rest.trim();
  const unitMatch = /^([^\s\d.,()]+)\.?(?:\s+of\b)?\s*/i.exec(rest);
  const unit = unitMatch ? ALIAS_TO_UNIT.get(unitKey(unitMatch[1])) : undefined;
  const name = (unit && unitMatch ? rest.slice(unitMatch[0].length) : rest).replace(/^of\s+/i, '').trim();
  return { amount: number.value, unit, name };
}

/** Grams per millilitre for an ingredient, when the charts cover it. */
export function densityOf(name: string): number | undefined {
  // Chocolate (even milk chocolate) has no reliable weight per cup.
  if (/chocolate|שוקולד/i.test(name)) return undefined;
  const entry = DENSITIES.find((item) => item.match.test(name));
  return entry ? entry.gramsPerCup / US_CUP_ML : undefined;
}

function roundNice(value: number): number {
  if (value >= 100) return Math.round(value / 5) * 5;
  if (value >= 10) return Math.round(value);
  return Math.round(value * 10) / 10;
}

/** 0.75 → "¾", 1.5 → "1½" (nearest common kitchen fraction). */
export function kitchenNumber(value: number): string {
  const whole = Math.floor(value + 1e-9);
  const part = value - whole;
  const options: [number, string][] = [
    [0, ''],
    [0.25, '¼'],
    [1 / 3, '⅓'],
    [0.5, '½'],
    [2 / 3, '⅔'],
    [0.75, '¾'],
    [1, ''],
  ];
  let best = options[0];
  for (const option of options) if (Math.abs(option[0] - part) < Math.abs(best[0] - part)) best = option;
  const base = best[0] === 1 ? whole + 1 : whole;
  if (!best[1]) return String(base);
  return base ? `${base}${best[1]}` : best[1];
}

export interface Conversion {
  unit: string;
  /** Formatted amount, e.g. "250" or "1½". */
  amount: string;
}

/** Liquids are measured in cups and liters; everything else in grams and cups. */
const LIQUID = /water|milk|cream|\boil\b|juice|broth|stock|wine|vinegar|soy sauce|coffee|\btea\b|beer|מים|חלב|שמנת|שמן|מיץ|ציר|יין|חומץ|רוויון|ריוויון|רוטב סויה|קפה|תה|בירה/i;
const NOT_LIQUID = /sour cream|cream cheese|ice cream|chocolate|powder|butter|שמנת חמוצה|גבינת שמנת|גלידה|שוקולד|אבקת/i;

export function isLiquid(name: string, unit?: string): boolean {
  if (unit === 'ml' || unit === 'l') return true;
  return LIQUID.test(name) && !NOT_LIQUID.test(name);
}

/** Below about ¼ cup a cup measure says little ("0 cups"), so it is left out. */
const MIN_CUP_ML = 55;

/** 0.25 → "¼" when a kitchen fraction is close enough, otherwise "0.3". */
function literNumber(liters: number): string {
  const kitchen = kitchenNumber(liters);
  const value = parseFloat(kitchen.replace('¼', '.25').replace('⅓', '.333').replace('½', '.5').replace('⅔', '.667').replace('¾', '.75')) || 0;
  const asNumber = /^\d*[¼⅓½⅔¾]$/.test(kitchen) || /^\d+$/.test(kitchen) ? value : NaN;
  if (Number.isFinite(asNumber) && asNumber > 0 && Math.abs(asNumber - liters) / liters < 0.05) return kitchen;
  return String(Math.round(liters * 100) / 100);
}

/**
 * Other ways to measure an ingredient, kept to what a home kitchen uses:
 * grams and cups, or cups and liters for liquids. Weight ↔ volume needs the
 * ingredient's weight per cup.
 */
export function conversionsFor(ingredient: string): Conversion[] {
  const parsed = parseAmount(ingredient);
  if (!parsed?.unit) return [];
  const def = UNITS[parsed.unit];
  const name = parsed.name || ingredient;
  const density = densityOf(name);
  const grams = def.kind === 'weight' ? parsed.amount * def.base : density ? parsed.amount * def.base * density : undefined;
  const ml = def.kind === 'volume' ? parsed.amount * def.base : density && grams !== undefined ? grams / density : undefined;
  const liquid = isLiquid(name, parsed.unit);

  const out: Conversion[] = [];
  const add = (unit: string, amount: string | undefined) => {
    if (!amount || amount === '0' || unit === parsed.unit) return;
    out.push({ unit, amount });
  };
  if (!liquid && grams !== undefined && grams > 0) add('g', String(roundNice(grams)));
  if (ml !== undefined && ml >= MIN_CUP_ML) add('cup', kitchenNumber(ml / UNITS.cup.base));
  if (liquid && ml !== undefined && ml > 0) add('l', literNumber(ml / 1000));
  return out;
}

// ---------------------------------------------------------------------------
// Swaps: only dairy → non-dairy (parve), e.g. milk chocolate → dark chocolate.
// Other ingredients are not offered swaps.

export type SwapTag = 'dairy-free' | 'vegan';

export interface Swap {
  en: string;
  he: string;
  /** Why or when it works. */
  noteEn?: string;
  noteHe?: string;
  tags: SwapTag[];
}

interface SwapRule {
  match: RegExp;
  /** Skip when the ingredient is already non-dairy (e.g. "oat milk"). */
  unless?: RegExp;
  swaps: Swap[];
}

/** Already non-dairy: no swap needed. */
const NON_DAIRY = /vegan|plant|parve|pareve|dairy[- ]free|non[- ]dairy|צמחי|טבעוני|פרווה|פרוה|ללא חלב/i;

const PARVE_LABEL = { noteEn: 'Check the label says dairy-free (parve)', noteHe: 'בדקו שכתוב על האריזה פרווה' };

const SWAP_RULES: SwapRule[] = [
  {
    match: /milk chocolate|שוקולד חלב/i,
    swaps: [
      { en: 'Dark chocolate, same amount', he: 'שוקולד מריר, באותה כמות', noteEn: 'Less sweet; check the label says dairy-free (parve)', noteHe: 'פחות מתוק; בדקו שכתוב על האריזה פרווה', tags: ['dairy-free', 'vegan'] },
    ],
  },
  {
    match: /white chocolate|שוקולד לבן/i,
    swaps: [
      { en: 'Dairy-free white chocolate, same amount', he: 'שוקולד לבן פרווה, באותה כמות', tags: ['dairy-free', 'vegan'] },
      { en: 'Dark chocolate, same amount', he: 'שוקולד מריר, באותה כמות', noteEn: 'Changes the flavor and color', noteHe: 'משנה את הטעם והצבע', tags: ['dairy-free', 'vegan'] },
    ],
  },
  {
    match: /cream cheese|גבינת שמנת/i,
    swaps: [{ en: 'Dairy-free cream cheese, same amount', he: 'גבינת שמנת צמחית, באותה כמות', tags: ['dairy-free', 'vegan'] }],
  },
  {
    match: /buttermilk|רוויון|ריוויון|בטרמילק/i,
    swaps: [
      { en: 'Plant milk + 1 tbsp lemon juice or vinegar per cup (rest 5 min)', he: 'חלב צמחי + כף מיץ לימון או חומץ לכל כוס (להמתין 5 דקות)', tags: ['dairy-free', 'vegan'] },
    ],
  },
  {
    match: /sour cream|שמנת חמוצה/i,
    swaps: [{ en: 'Plant yogurt, same amount', he: 'יוגורט צמחי, באותה כמות', tags: ['dairy-free', 'vegan'] }],
  },
  {
    match: /cream\b|שמנת/i,
    swaps: [
      { en: 'Non-dairy whipping cream, same amount', he: 'שמנת צמחית להקצפה, באותה כמות', noteEn: 'Whips like cream', noteHe: 'מוקצפת כמו שמנת', tags: ['dairy-free'] },
      { en: 'Coconut cream, same amount', he: 'קרם קוקוס, באותה כמות', noteEn: 'For cooking and baking', noteHe: 'לבישול ואפייה', tags: ['dairy-free', 'vegan'] },
    ],
  },
  {
    match: /yogh?urt|יוגורט/i,
    swaps: [{ en: 'Plant yogurt, same amount', he: 'יוגורט צמחי, באותה כמות', tags: ['dairy-free', 'vegan'] }],
  },
  {
    match: /\bmilk\b|חלב/i,
    unless: /oat|soy|almond|coconut|rice|שיבולת|סויה|שקדים|קוקוס|אורז/i,
    swaps: [
      { en: 'Oat, soy or almond milk, same amount', he: 'חלב שיבולת שועל, סויה או שקדים, באותה כמות', tags: ['dairy-free', 'vegan'] },
      { en: 'Water, same amount', he: 'מים, באותה כמות', noteEn: 'A little less rich; fine in breads, pancakes and sauces', noteHe: 'פחות עשיר; מתאים ללחמים, פנקייקים ורטבים', tags: ['dairy-free', 'vegan'] },
    ],
  },
  {
    match: /butter|חמאה/i,
    unless: /peanut|almond|nut|cocoa|shea|בוטנים|שקדים|אגוזים|קקאו/i,
    swaps: [
      { en: 'Margarine or vegan butter, same amount', he: 'מרגרינה או חמאה צמחית, באותה כמות', ...PARVE_LABEL, tags: ['dairy-free', 'vegan'] },
      { en: 'Oil: ¾ of the amount', he: 'שמן: ¾ מהכמות', noteEn: 'Best where the butter is melted', noteHe: 'הכי טוב כשהחמאה מומסת', tags: ['dairy-free', 'vegan'] },
      { en: 'Coconut oil: 20% less', he: 'שמן קוקוס: 20% פחות', tags: ['dairy-free', 'vegan'] },
    ],
  },
  {
    match: /cheese|parmesan|mozzarella|feta|ricotta|cheddar|גבינ|מוצרלה|פרמזן|פטה|ריקוטה|צ'דר|קוטג'/i,
    swaps: [{ en: 'Plant-based cheese, same amount', he: 'גבינה צמחית, באותה כמות', ...PARVE_LABEL, tags: ['dairy-free', 'vegan'] }],
  },
];

/** Non-dairy swaps for a dairy ingredient (first matching rule); [] for anything else. */
export function swapsFor(ingredient: string): Swap[] {
  if (NON_DAIRY.test(ingredient)) return [];
  const rule = SWAP_RULES.find((item) => item.match.test(ingredient) && !item.unless?.test(ingredient));
  return rule?.swaps ?? [];
}

/** Whether the ⓘ sheet has anything to offer: a conversion or a non-dairy swap. */
export function hasIngredientHelp(ingredient: string): boolean {
  return conversionsFor(ingredient).length > 0 || swapsFor(ingredient).length > 0;
}
