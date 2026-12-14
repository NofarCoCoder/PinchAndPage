/**
 * Spots cooking times inside a step so the app can offer a one-tap timer:
 * "bake for 25 minutes", "1½ hours", "10-12 min", "30 seconds",
 * "25 דקות", "חצי שעה", "שעה וחצי", "שעתיים", "רבע שעה".
 */
export interface StepTime {
  seconds: number;
  /** The words in the step that gave this time ("25 minutes"). */
  text: string;
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

function toNumber(raw: string): number {
  const cleaned = raw.trim();
  const mixed = /^(\d+)\s*([½¼¾⅓⅔])$/.exec(cleaned);
  if (mixed) return Number(mixed[1]) + FRACTIONS[mixed[2]];
  if (FRACTIONS[cleaned] !== undefined) return FRACTIONS[cleaned];
  return parseFloat(cleaned.replace(',', '.'));
}

const NUMBER = String.raw`(\d+(?:[.,]\d+)?\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔])`;
const RANGE = String.raw`${NUMBER}(?:\s*(?:-|–|to|עד)\s*${NUMBER})?`;
const UNIT_SECONDS: [RegExp, number][] = [
  [/^(h|hr|hrs|hour|hours|שעה|שעות)$/i, 3600],
  [/^(m|min|mins|minute|minutes|דק|דק'|דקה|דקות)$/i, 60],
  [/^(s|sec|secs|second|seconds|שנ|שניה|שנייה|שניות)$/i, 1],
];
const NUMERIC_TIME = new RegExp(
  String.raw`${RANGE}\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s|שעות|שעה|דקות|דקה|דק'|דק|שניות|שנייה|שניה|שנ)(?![\p{L}])`,
  'giu'
);
// Hebrew times written in words.
const WORD_TIMES: [RegExp, number][] = [
  [/שעה וחצי/g, 5400],
  [/שעתיים/g, 7200],
  [/חצי שעה/g, 1800],
  [/רבע שעה/g, 900],
  [/(?<![\p{L}])כשעה(?![\p{L}])|(?<![\p{L}\d] ?)(?<![\p{L}])שעה(?![\p{L}])(?! וחצי)/gu, 3600],
];

export function timesInStep(step: string): StepTime[] {
  const found: { index: number; time: StepTime }[] = [];
  const taken: [number, number][] = [];
  const overlaps = (start: number, end: number) => taken.some(([a, b]) => start < b && end > a);

  for (const match of step.matchAll(NUMERIC_TIME)) {
    const [text, first, second, unit] = match;
    const perUnit = UNIT_SECONDS.find(([pattern]) => pattern.test(unit))?.[1];
    if (!perUnit) continue;
    // "10-12 min": start with the shorter time; checking early is safer than overcooking.
    const amount = Math.min(toNumber(first), second ? toNumber(second) : Infinity);
    const seconds = Math.round(amount * perUnit);
    if (!seconds || seconds > 24 * 3600) continue;
    const start = match.index ?? 0;
    taken.push([start, start + text.length]);
    found.push({ index: start, time: { seconds, text: text.trim() } });
  }
  for (const [pattern, seconds] of WORD_TIMES) {
    for (const match of step.matchAll(pattern)) {
      const start = match.index ?? 0;
      if (overlaps(start, start + match[0].length)) continue;
      taken.push([start, start + match[0].length]);
      found.push({ index: start, time: { seconds, text: match[0] } });
    }
  }

  // "1 hour 15 minutes" → one 75-minute timer.
  found.sort((a, b) => a.index - b.index);
  const merged: StepTime[] = [];
  let previousEnd = -1;
  for (const { index, time } of found) {
    const last = merged[merged.length - 1];
    const gap = step.slice(previousEnd, index);
    if (last && previousEnd >= 0 && /^\s*(and|ו)?\s*$/i.test(gap) && last.seconds >= 3600 && time.seconds < 3600) {
      merged[merged.length - 1] = { seconds: last.seconds + time.seconds, text: `${last.text}${gap}${time.text}` };
    } else {
      merged.push(time);
    }
    previousEnd = index + time.text.length;
  }

  const seen = new Set<number>();
  return merged.filter((time) => (seen.has(time.seconds) ? false : (seen.add(time.seconds), true)));
}

/** "1:05:00", "12:30" */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
