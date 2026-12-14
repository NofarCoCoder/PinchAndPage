/**
 * Built-in recipe tags. Recipes store these stable keys (the app shows them in the
 * current language); any other string in recipe.tags is a tag the person typed
 * themselves and is shown exactly as written.
 *
 * Keep in sync with BUILTIN_TAG_KEYS in supabase/functions/_shared/recipe-parse.ts
 * (a unit test checks that the two lists match).
 */
export const TAG_GROUPS = {
  diet: ['gluten-free', 'dairy-free', 'egg-free', 'nut-free', 'sugar-free', 'vegan', 'vegetarian'],
  kosher: ['meat', 'dairy', 'parve'],
  equipment: ['no-oven', 'no-mixer', 'no-cook', 'one-pot', 'air-fryer'],
  time: ['ready-10', 'ready-30', 'ready-60'],
  occasion: ['kid-friendly', 'make-ahead', 'freezer-friendly', 'holiday'],
} as const;

export type TagGroup = keyof typeof TAG_GROUPS;
export type BuiltInTag = (typeof TAG_GROUPS)[TagGroup][number];

export const BUILTIN_TAGS: readonly BuiltInTag[] = Object.values(TAG_GROUPS).flat();
const BUILTIN_SET = new Set<string>(BUILTIN_TAGS);

export const TAG_LIMITS = { maxTags: 20, maxLength: 30 } as const;

export function isBuiltInTag(tag: string): tag is BuiltInTag {
  return BUILTIN_SET.has(tag);
}

/** Trims, drops blanks and duplicates (case-insensitive) and applies the limits. */
export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.replace(/\s+/g, ' ').trim().slice(0, TAG_LIMITS.maxLength);
    const key = tag.toLocaleLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= TAG_LIMITS.maxTags) break;
  }
  return result;
}

/** Built-in tags first (in catalogue order), then the person's own tags. */
export function sortTags(tags: readonly string[]): string[] {
  const builtIn = BUILTIN_TAGS.filter((tag) => tags.includes(tag));
  const custom = tags.filter((tag) => !isBuiltInTag(tag));
  return [...builtIn, ...custom];
}

/** "25 min" / "1 hr 10 min" / "45" → minutes, or undefined when unclear. */
export function parseMinutes(text: string | undefined | null): number | undefined {
  if (!text) return undefined;
  const value = text.toLowerCase();
  // Not \b: it treats Hebrew letters as non-word characters, and "1h30" has no break after "h".
  const hours = /(\d+(?:[.,]\d+)?)\s*(hours|hour|hrs|hr|h|שעות|שעה)(?![a-z])/.exec(value);
  const minutes = /(\d+)\s*(m|min|mins|minute|minutes|דק|דקה|דקות)/.exec(value);
  let total = 0;
  if (hours) total += Math.round(parseFloat(hours[1].replace(',', '.')) * 60);
  if (minutes) total += Number(minutes[1]);
  if (!hours && !minutes && /^\s*\d+\s*$/.test(value)) total = Number(value);
  if (hours && !minutes) {
    // "1h30", "1 hr 15": minutes written after the hours without a unit.
    const after = /(?:hours|hour|hrs|hr|h)\s*(\d+)\s*$/.exec(value);
    if (after) total += Number(after[1]);
  }
  if (/שעתיים/.test(value)) total = 120 + (minutes ? Number(minutes[1]) : 0);
  if (/שעה וחצי/.test(value)) total = 90;
  else if (/חצי שעה/.test(value)) total = 30;
  else if (/^\s*שעה\s*$/.test(value)) total = 60;
  return total > 0 ? total : undefined;
}

/** The time tag that fits a total time, if any. */
export function timeTagFor(minutes: number | undefined): BuiltInTag | undefined {
  if (!minutes) return undefined;
  if (minutes <= 10) return 'ready-10';
  if (minutes <= 30) return 'ready-30';
  if (minutes <= 60) return 'ready-60';
  return undefined;
}
