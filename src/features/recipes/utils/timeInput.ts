import { parseMinutes } from '../tags/recipeTags';

export type TimeUnit = 'minutes' | 'hours';

export interface TimeInput {
  /** Digits only, plus one decimal point for hours ("1.5"). */
  amount: string;
  unit: TimeUnit;
}

/** Keeps only what the time box accepts: digits, and for hours one decimal point. */
export function cleanAmount(text: string, unit: TimeUnit): string {
  const normalized = text.replace(',', '.');
  if (unit === 'minutes') return normalized.replace(/\D/g, '').slice(0, 4);
  const [whole = '', ...rest] = normalized.replace(/[^\d.]/g, '').split('.');
  const fraction = rest.join('').slice(0, 2);
  return (normalized.includes('.') ? `${whole.slice(0, 3)}.${fraction}` : whole.slice(0, 3));
}

/** A saved time ("45 min", "1h30", "שעה וחצי") as a number and a unit: whole hours become hours. */
export function splitTime(prepTime: string | undefined): TimeInput {
  const minutes = parseMinutes(prepTime);
  if (!minutes) return { amount: '', unit: 'minutes' };
  if (minutes >= 60 && minutes % 30 === 0) {
    const hours = minutes / 60;
    return { amount: String(hours), unit: 'hours' };
  }
  return { amount: String(minutes), unit: 'minutes' };
}

/** The time to save ("45 min", "1.5 hr"); undefined when the box is empty or zero. */
export function joinTime({ amount, unit }: TimeInput): string | undefined {
  const value = parseFloat(amount);
  if (!(value > 0)) return undefined;
  return unit === 'hours' ? `${value} hr` : `${Math.round(value)} min`;
}
