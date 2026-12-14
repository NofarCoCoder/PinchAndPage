import type { TFunction } from 'i18next';
import { parseMinutes } from '@/features/recipes/tags/recipeTags';

/**
 * A length of time for people: "25 min", "1 hr", "1 hr 30 min" — and in
 * Hebrew "שעה", "שעתיים", "שעה וחצי". An hour or more is never shown in minutes.
 */
export function formatMinutes(totalMinutes: number, t: TFunction): string {
  const minutes = Math.round(totalMinutes);
  if (minutes < 60) return t('time.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hoursText = t('time.hours', { count: hours });
  if (!rest) return hoursText;
  if (rest === 30) return t('time.hoursHalf', { hours: hoursText });
  return t('time.hoursMinutes', { hours: hoursText, minutes: t('time.minutes', { count: rest }) });
}

/** A recipe's time as typed ("90 minutes", "1h30", "שעה וחצי") shown consistently; unreadable text is kept. */
export function displayRecipeTime(prepTime: string | undefined, t: TFunction): string {
  if (!prepTime) return '';
  const minutes = parseMinutes(prepTime);
  return minutes && minutes > 0 ? formatMinutes(minutes, t) : prepTime;
}
