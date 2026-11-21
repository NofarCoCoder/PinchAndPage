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
  confidence?: Partial<Record<'title' | 'ingredients' | 'instructions' | 'prepTime', Confidence>>;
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
    });
    if (draft.title && (draft.ingredients.length || draft.instructions)) return draft;
  }
  return undefined;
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
