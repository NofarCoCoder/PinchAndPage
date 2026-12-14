import { contrast } from '@/theme/colorMath';
import type { ColorPalette } from '@/theme';

export { customPalette } from '@/theme';

/** Button text on the accent, text on the page and links on cards are easy to read. */
export function contrastOk(palette: ColorPalette, label = ''): boolean {
  const checks: [string, number, number][] = [
    ['onAccent/accent', contrast(palette.onAccent, palette.accent), 4.5],
    ['onDeep/accentDeep', contrast(palette.onDeep, palette.accentDeep), 4.5],
    ['ink/paper', contrast(palette.ink, palette.paper), 7],
    ['ink/raised', contrast(palette.ink, palette.raised), 7],
    ['muted/raised', contrast(palette.muted, palette.raised), 4],
    ['accent/raised', contrast(palette.accent, palette.raised), 3.5],
  ];
  const failed = checks.filter(([, ratio, min]) => ratio < min);
  if (failed.length) console.warn(label, failed.map(([name, ratio]) => `${name} ${ratio.toFixed(2)}`).join(', '));
  return failed.length === 0;
}
