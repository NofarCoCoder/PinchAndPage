// Pure helpers shared by the import Edge Functions (no Deno APIs, so the app's
// Jest suite can test them too). Every import source ends in `normalizeDraft`,
// which produces the RecipeDraft shape defined in src/shared/types.ts.

export type Confidence = 'high' | 'medium' | 'low';
export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface RecipeDraft {
  title: string;
  ingredients: string[];
  instructions: string;
  prepTime?: string;
  difficulty?: Difficulty;
  sourceType?: 'link' | 'photo';
  sourceUrl?: string;
  imageUrl?: string;
  /** Built-in tag keys only (the person adds their own in the app). */
  tags?: string[];
  confidence?: Partial<Record<'title' | 'ingredients' | 'instructions' | 'prepTime', Confidence>>;
}

/** Same keys as src/features/recipes/tags/recipeTags.ts (a unit test keeps them equal). */
export const BUILTIN_TAG_KEYS = [
  'gluten-free',
  'dairy-free',
  'egg-free',
  'nut-free',
  'sugar-free',
  'vegan',
  'vegetarian',
  'meat',
  'dairy',
  'parve',
  'no-oven',
  'no-mixer',
  'no-cook',
  'one-pot',
  'air-fryer',
  'ready-10',
  'ready-30',
  'ready-60',
  'kid-friendly',
  'make-ahead',
  'freezer-friendly',
  'holiday',
] as const;
const BUILTIN_TAG_SET = new Set<string>(BUILTIN_TAG_KEYS);
const TIME_TAGS = ['ready-10', 'ready-30', 'ready-60'];

/** The time tag for a total time in minutes, if it is an hour or less. */
export function timeTagFor(minutes: number): string | undefined {
  if (minutes <= 0) return undefined;
  if (minutes <= 10) return 'ready-10';
  if (minutes <= 30) return 'ready-30';
  if (minutes <= 60) return 'ready-60';
  return undefined;
}

/** Minutes in "1 hr 30 min", "45 min", "PT45M", "45 דקות" or "שעה"; 0 when unclear. */
export function minutesInText(text: string | undefined): number {
  if (!text) return 0;
  const iso = minutesOf(text);
  if (iso) return iso;
  const value = text.toLowerCase();
  const hours = /(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hour|hours|שעה|שעות)(?![a-z])/.exec(value);
  const mins = /(\d+)\s*(m|min|mins|minute|minutes|דק|דקה|דקות)/.exec(value);
  let total = 0;
  if (hours) total += Math.round(parseFloat(hours[1].replace(',', '.')) * 60);
  if (mins) total += Number(mins[1]);
  if (!total && /שעה וחצי/.test(value)) total = 90;
  else if (!total && /חצי שעה/.test(value)) total = 30;
  else if (!total && /^\s*שעה\s*$/.test(value)) total = 60;
  return total;
}

export const LIMITS = {
  titleChars: 100,
  ingredientLines: 100,
  ingredientChars: 300,
  instructionChars: 20_000,
  pageTextChars: 15_000,
} as const;

// ---------------------------------------------------------------------------
// Text helpers

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  deg: '°',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** Strips tags, decodes entities and collapses whitespace (keeps no line breaks). */
export function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return decodeEntities(value.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Readable text of a web page for the AI fallback: no scripts, styles or chrome. */
export function htmlToText(html: string, maxChars: number = LIMITS.pageTextChars): string {
  const text = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(text)
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, maxChars);
}

/** Reads <meta property|name="key" content="..."> in either attribute order. */
export function extractMeta(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["']`, 'i'),
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(html);
    if (match?.[1]) return cleanText(match[1]);
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Durations

/** "PT1H30M" -> "1 hr 30 min"; returns undefined for anything else. */
export function formatIsoDuration(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(
    value.trim()
  );
  if (!match) return undefined;
  const days = Number(match[1] ?? 0);
  const totalMinutes = Math.round(days * 1440 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0) + Number(match[4] ?? 0) / 60);
  if (totalMinutes <= 0) return undefined;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours && minutes) return `${hours} hr ${minutes} min`;
  if (hours) return `${hours} hr`;
  return `${minutes} min`;
}

function minutesOf(value: unknown): number {
  const formatted = formatIsoDuration(value);
  if (!formatted) return 0;
  const hours = /(\d+) hr/.exec(formatted);
  const minutes = /(\d+) min/.exec(formatted);
  return Number(hours?.[1] ?? 0) * 60 + Number(minutes?.[1] ?? 0);
}

// ---------------------------------------------------------------------------
// schema.org Recipe (JSON-LD)

type JsonNode = Record<string, unknown>;

function isRecipeNode(node: unknown): node is JsonNode {
  if (!node || typeof node !== 'object') return false;
  const type = (node as JsonNode)['@type'];
  const types = Array.isArray(type) ? type : [type];
  return types.some((t) => typeof t === 'string' && /(^|[:/])Recipe$/i.test(t));
}

function findRecipeNode(value: unknown, depth = 0): JsonNode | undefined {
  if (depth > 8 || !value || typeof value !== 'object') return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findRecipeNode(item, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  if (isRecipeNode(value)) return value;
  const node = value as JsonNode;
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    const found = findRecipeNode(node[key], depth + 1);
    if (found) return found;
  }
  return undefined;
}

function instructionLines(value: unknown, depth = 0): string[] {
  if (depth > 6 || value == null) return [];
  if (typeof value === 'string') {
    const cleaned = decodeEntities(value.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li)>/gi, '\n').replace(/<[^>]+>/g, ' '));
    return cleaned
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }
  if (Array.isArray(value)) return value.flatMap((item) => instructionLines(item, depth + 1));
  if (typeof value === 'object') {
    const node = value as JsonNode;
    if (node.itemListElement) {
      const lines = instructionLines(node.itemListElement, depth + 1);
      const name = cleanText(node.name);
      // HowToSection: keep its heading as a step label when it adds information.
      return name && lines.length > 1 ? [`${name}:`, ...lines] : lines;
    }
    return instructionLines(node.text ?? node.name ?? node.description, depth + 1);
  }
  return [];
}

function firstImage(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return firstImage(value[0]);
  if (value && typeof value === 'object') return firstImage((value as JsonNode).url ?? (value as JsonNode).contentUrl);
  return undefined;
}

function parseJsonLdBlock(raw: string): unknown {
  const body = raw
    .replace(/^\s*<!--/, '')
    .replace(/-->\s*$/, '')
    .replace(/^\s*\/\/\s*<!\[CDATA\[/, '')
    .replace(/\/\/\s*\]\]>\s*$/, '')
    .trim();
  try {
    return JSON.parse(body);
  } catch {
    // Some sites leave raw control characters inside strings.
    try {
      return JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' '));
    } catch {
      return undefined;
    }
  }
}

/** Finds a schema.org Recipe in the page's JSON-LD and maps it to a draft. */
export function extractJsonLdRecipe(html: string): RecipeDraft | undefined {
  const blocks = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const block of blocks) {
    const recipe = findRecipeNode(parseJsonLdBlock(block[1]));
    if (!recipe) continue;

    const ingredientsRaw = recipe.recipeIngredient ?? recipe.ingredients;
    const ingredients = (Array.isArray(ingredientsRaw) ? ingredientsRaw : [ingredientsRaw])
      .map(cleanText)
      .filter(Boolean);
    const steps = instructionLines(recipe.recipeInstructions);

    const total = minutesOf(recipe.totalTime);
    const combined = minutesOf(recipe.prepTime) + minutesOf(recipe.cookTime);
    const minutes = total || combined;
    const prepTime = minutes ? formatIsoDuration(`PT${minutes}M`) : undefined;

    const draft = normalizeDraft({
      title: cleanText(recipe.name ?? recipe.headline),
      ingredients,
      instructions: steps.join('\n'),
      prepTime,
      imageUrl: firstImage(recipe.image),
      tags: tagsFromJsonLd(recipe),
    });
    if (draft.title && (draft.ingredients.length || draft.instructions)) return draft;
  }
  return undefined;
}

/** Tags a site declared: schema.org diets plus well-known keywords. */
const DIET_TAGS: Record<string, string> = {
  glutenfreediet: 'gluten-free',
  vegandiet: 'vegan',
  vegetariandiet: 'vegetarian',
  lowlactosediet: 'dairy-free',
  kosherdiet: '',
};
const KEYWORD_TAGS: [RegExp, string][] = [
  [/gluten[- ]?free|ללא גלוטן/i, 'gluten-free'],
  [/dairy[- ]?free|non[- ]?dairy|ללא חלב/i, 'dairy-free'],
  [/egg[- ]?free|ללא ביצים/i, 'egg-free'],
  [/nut[- ]?free|ללא אגוזים/i, 'nut-free'],
  [/sugar[- ]?free|ללא סוכר/i, 'sugar-free'],
  [/\bvegan\b|טבעוני/i, 'vegan'],
  [/\bvegetarian\b|צמחוני/i, 'vegetarian'],
  [/\bparve\b|\bpareve\b|פרווה/i, 'parve'],
  [/\bno[- ]bake\b|ללא אפייה/i, 'no-oven'],
  [/\bone[- ](pot|pan)\b/i, 'one-pot'],
  [/\bair[- ]?fryer\b|אייר פרייר|סיר טיגון/i, 'air-fryer'],
  [/\bmake[- ]ahead\b/i, 'make-ahead'],
  [/\bfreezer[- ]friendly\b/i, 'freezer-friendly'],
  [/\bkid[- ]friendly\b/i, 'kid-friendly'],
];

export function tagsFromJsonLd(recipe: Record<string, unknown>): string[] {
  const tags = new Set<string>();
  const diets = Array.isArray(recipe.suitableForDiet) ? recipe.suitableForDiet : [recipe.suitableForDiet];
  for (const diet of diets) {
    if (typeof diet !== 'string') continue;
    const key = diet.replace(/^.*[/#:]/, '').toLowerCase();
    if (DIET_TAGS[key]) tags.add(DIET_TAGS[key]);
  }
  const keywordText = [recipe.keywords, recipe.recipeCategory]
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value): value is string => typeof value === 'string')
    .join(', ');
  for (const [pattern, tag] of KEYWORD_TAGS) {
    if (pattern.test(keywordText)) tags.add(tag);
  }
  return [...tags];
}

// ---------------------------------------------------------------------------
// Normalization (every source ends here)

function asDifficulty(value: unknown): Difficulty | undefined {
  if (typeof value !== 'string') return undefined;
  const lower = value.trim().toLowerCase();
  if (lower === 'easy') return 'Easy';
  if (lower === 'medium') return 'Medium';
  if (lower === 'hard') return 'Hard';
  return undefined;
}

export function normalizeDraft(raw: Partial<Record<keyof RecipeDraft, unknown>>): RecipeDraft {
  const title = cleanText(raw.title).slice(0, LIMITS.titleChars);

  const seen = new Set<string>();
  const ingredients = (Array.isArray(raw.ingredients) ? raw.ingredients : [])
    .map((line) => cleanText(line).replace(/^[-*•▢□]\s*/, '').slice(0, LIMITS.ingredientChars))
    .filter((line) => {
      const key = line.toLowerCase();
      if (!line || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, LIMITS.ingredientLines);

  const instructions = (typeof raw.instructions === 'string' ? raw.instructions : '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, LIMITS.instructionChars);

  const draft: RecipeDraft = { title, ingredients, instructions };

  const prepTime = cleanText(raw.prepTime);
  if (prepTime) draft.prepTime = prepTime.slice(0, 40);
  const difficulty = asDifficulty(raw.difficulty);
  if (difficulty) draft.difficulty = difficulty;
  if (raw.sourceType === 'link' || raw.sourceType === 'photo') draft.sourceType = raw.sourceType;
  if (typeof raw.sourceUrl === 'string' && /^https?:\/\//i.test(raw.sourceUrl)) draft.sourceUrl = raw.sourceUrl;
  if (typeof raw.imageUrl === 'string' && /^https:\/\//i.test(raw.imageUrl)) draft.imageUrl = raw.imageUrl;

  // Tags: built-in keys only, plus the time tag that fits the total time.
  const tags: string[] = [];
  for (const value of Array.isArray(raw.tags) ? raw.tags : []) {
    if (typeof value === 'string' && BUILTIN_TAG_SET.has(value) && !tags.includes(value)) tags.push(value);
  }
  if (!tags.some((tag) => TIME_TAGS.includes(tag))) {
    const timeTag = timeTagFor(minutesInText(draft.prepTime));
    if (timeTag) tags.push(timeTag);
  }
  if (tags.length) draft.tags = tags.slice(0, 20);

  if (raw.confidence && typeof raw.confidence === 'object') {
    const confidence: RecipeDraft['confidence'] = {};
    for (const key of ['title', 'ingredients', 'instructions', 'prepTime'] as const) {
      const value = (raw.confidence as Record<string, unknown>)[key];
      if (value === 'high' || value === 'medium' || value === 'low') confidence[key] = value;
    }
    if (Object.keys(confidence).length) draft.confidence = confidence;
  }

  return draft;
}

// ---------------------------------------------------------------------------
// URL safety

/** Only public http(s) pages: blocks localhost, private ranges and credentials (basic SSRF guard). */
export function isPublicHttpUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (url.username || url.password) return false;
  if (url.port && !['80', '443'].includes(url.port)) return false;

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  if (!host.includes('.') && !host.includes(':')) return false;

  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
  }
  if (host.includes(':')) {
    if (host === '::1' || host === '::' || /^f[cd]/.test(host) || /^fe80/.test(host) || host.startsWith('::ffff:')) {
      return false;
    }
  }
  return true;
}

export function isTikTokUrl(value: string): boolean {
  try {
    return /(^|\.)tiktok\.com$/i.test(new URL(value).hostname);
  } catch {
    return false;
  }
}

/** Finds the first URL in shared text such as "Check this out https://vm.tiktok.com/abc/". */
export function findFirstUrl(text: string): string | undefined {
  const match = /https?:\/\/[^\s<>"']+/i.exec(text);
  return match?.[0].replace(/[),.;!?]+$/, '');
}

// ---------------------------------------------------------------------------
// TikTok

/** Share links from the TikTok app ("vt.tiktok.com/…", "vm.tiktok.com/…", "tiktok.com/t/…") redirect to the video. */
export function isTikTokShortUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return /^(vm|vt)\.tiktok\.com$/i.test(url.hostname) || (isTikTokUrl(value) && url.pathname.startsWith('/t/'));
  } catch {
    return false;
  }
}

/** The video address without tracking parameters (TikTok's caption lookup wants the plain address). */
export function canonicalTikTokUrl(value: string): string {
  const url = new URL(value);
  url.search = '';
  url.hash = '';
  return url.toString();
}

const GENERIC_TIKTOK_TEXT = /^(tiktok|make your day|tiktok - make your day|watch more.*on tiktok.*)$/i;

/**
 * The video description from a TikTok video page, for when the caption lookup
 * refuses: the page's embedded data ("desc"), else its og:description.
 */
export function tiktokDescriptionFromHtml(html: string): string | undefined {
  const candidates: string[] = [];
  const desc = /"desc"\s*:\s*"((?:[^"\\]|\\.){3,})"/.exec(html);
  if (desc) {
    try {
      candidates.push(JSON.parse(`"${desc[1]}"`) as string);
    } catch {
      // Malformed escape; try the meta tags.
    }
  }
  const og = extractMeta(html, 'og:description');
  if (og) candidates.push(og);
  const meta = extractMeta(html, 'description');
  if (meta) candidates.push(meta);
  for (const candidate of candidates) {
    const text = candidate.trim();
    if (text.length >= 3 && !GENERIC_TIKTOK_TEXT.test(text)) return text;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Pasted recipe text (no AI): find the ingredient and method sections.

const INGREDIENT_HEADING =
  /^(ingredients?|ingredient list|what you(?:'|’)?ll need|you(?:'|’)?ll need|you will need|for the [\p{L} ]{2,30}|מצרכים|מרכיבים|רכיבים|חומרים|מה צריך)$/iu;
const METHOD_HEADING =
  /^(instructions?|method|directions?|preparation|steps|how to make(?: it)?|to make|אופן (?:ה)?הכנה|הוראות(?: ה)?הכנה|הכנה|שלבי (?:ה)?הכנה|דרך (?:ה)?הכנה|ההכנה)$/iu;
const LIST_MARKER = /^\s*(?:[-*•·▪◦‣–—]|\d{1,2}[.)]|step\s*\d+\s*[:.)-]?|שלב\s*\d+\s*[:.)-]?)\s*/iu;
const QUANTITY_START =
  /^\s*(?:[-*•·▪◦‣]\s*)?(?:\d+(?:[.,/]\d+)?|[½⅓⅔¼¾⅛]|a |an |one |two |three |half |pinch|חצי|רבע|כוס|כפית|כף|קורט|\d)/iu;

function headingText(line: string): string {
  return line
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/^[\s#*_>:\-–—•·=]+|[\s#*_:\-–—•·=]+$/g, '')
    .trim();
}

/** Splits pasted recipe text into title, ingredients and method. */
export function splitRecipeText(text: string): Partial<Record<keyof RecipeDraft, unknown>> {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  let title = '';
  const ingredients: string[] = [];
  const steps: string[] = [];
  let section: 'intro' | 'ingredients' | 'method' = 'intro';
  const intro: string[] = [];

  for (const line of lines) {
    const head = headingText(line);
    const [label, ...restParts] = head.split(/\s*:\s*/);
    const rest = restParts.join(': ').trim();
    if (INGREDIENT_HEADING.test(head) || (rest && INGREDIENT_HEADING.test(label))) {
      section = 'ingredients';
      if (rest && !INGREDIENT_HEADING.test(head)) ingredients.push(...rest.split(/\s*,\s*/).filter(Boolean));
      continue;
    }
    if (METHOD_HEADING.test(head) || (rest && METHOD_HEADING.test(label))) {
      section = 'method';
      if (rest && !METHOD_HEADING.test(head)) steps.push(rest);
      continue;
    }
    const item = line.replace(LIST_MARKER, '').trim();
    if (!item) continue;
    if (section === 'ingredients') ingredients.push(item);
    else if (section === 'method') steps.push(item);
    else intro.push(line);
  }

  if (!ingredients.length && !steps.length) {
    // No headings: short lines starting with a quantity are ingredients, the rest are steps.
    for (const [index, line] of intro.entries()) {
      if (index === 0 && !QUANTITY_START.test(line) && line.length <= 80) {
        title = headingText(line);
        continue;
      }
      if (QUANTITY_START.test(line) && line.length <= 80) ingredients.push(line.replace(LIST_MARKER, '').trim() || line);
      else steps.push(line.replace(LIST_MARKER, '').trim());
    }
  } else {
    const first = intro.find((line) => line.length <= 80);
    if (first) title = headingText(first);
  }

  // Only an explicit time line counts ("Total time: 40 min", "זמן הכנה: 30 דקות"),
  // not the minutes inside a step.
  const timeLine = lines.find((line) => /(total|prep|ready in|time\b|זמן|מוכן תוך)/iu.test(line) && minutesInText(line));
  const minutes = timeLine ? minutesInText(timeLine) : 0;
  return {
    title,
    ingredients,
    instructions: steps.join('\n'),
    prepTime: minutes ? `${minutes} min` : undefined,
  };
}

/**
 * The video file address embedded in a TikTok video page ("playAddr", or
 * "downloadAddr"), unescaped. Undefined when the page doesn't include one.
 */
export function tiktokVideoUrlFromHtml(html: string): string | undefined {
  for (const key of ['playAddr', 'downloadAddr']) {
    const match = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.){10,})"`).exec(html);
    if (!match) continue;
    try {
      const url = JSON.parse(`"${match[1]}"`) as string;
      if (/^https:\/\//i.test(url)) return url;
    } catch {
      // Try the next key.
    }
  }
  return undefined;
}
