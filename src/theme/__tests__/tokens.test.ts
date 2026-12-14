import fs from 'fs';
import path from 'path';
import { Colors, Typography, isTouchTargetValid } from '..';

const css = fs.readFileSync(path.join(__dirname, '../../global.css'), 'utf8');

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

describe('design tokens', () => {
  // rgba helpers (fills, the translucent bar) have no Tailwind class.
  it.each(Object.entries(Colors).filter(([, value]) => value.startsWith('#')))('Tailwind --color-%s matches src/theme', (name, value) => {
    const match = new RegExp(`--color-${kebab(name)}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
    expect(match?.[1].toLowerCase()).toBe(value.toLowerCase());
  });

  it('keeps the 44pt minimum tap target', () => {
    expect(Typography.minTap).toBeGreaterThanOrEqual(44);
    expect(isTouchTargetValid(44, 44)).toBe(true);
    expect(isTouchTargetValid(43, 60)).toBe(false);
  });
});
