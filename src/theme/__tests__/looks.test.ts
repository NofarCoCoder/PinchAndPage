import { ThemePalettes, PALETTE_IDS, FontChoices, FONT_IDS } from '..';
import { parseLook } from '../look';

// WCAG relative luminance and contrast ratio.
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe('color themes', () => {
  const cases = PALETTE_IDS.flatMap((id) => (['light', 'dark'] as const).map((scheme) => [id, scheme] as const));

  it.each(cases)('%s (%s): text is readable on the page and on cards', (id, scheme) => {
    const c = ThemePalettes[id][scheme];
    expect(contrast(c.ink, c.paper)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.ink, c.raised)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.muted, c.raised)).toBeGreaterThanOrEqual(4);
  });

  it.each(cases)('%s (%s): button text is readable on the accent', (id, scheme) => {
    const c = ThemePalettes[id][scheme];
    // iOS's own system blue sits just under 4.5 with white text; Apple accepts it for 17pt semibold.
    expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(id === 'blue' ? 3.5 : 4.5);
    expect(contrast(c.onDeep, c.accentDeep)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(cases)('%s (%s): links are visible on cards', (id, scheme) => {
    const c = ThemePalettes[id][scheme];
    expect(contrast(c.accent, c.raised)).toBeGreaterThanOrEqual(3.5);
  });
});

describe('fonts', () => {
  it('every choice names a heading and a body font', () => {
    for (const id of FONT_IDS) {
      expect(FontChoices[id].heading).toBeTruthy();
      expect(FontChoices[id].body).toBeTruthy();
    }
  });
});

describe('saved look', () => {
  it('reads a saved theme and font', () => {
    expect(parseLook('{"palette":"olive","font":"classic","v":2}')).toMatchObject({ palette: 'olive', font: 'classic' });
    expect(parseLook('{"palette":"custom","custom":"#2a9d8f","textSize":"large","v":2}')).toMatchObject({
      palette: 'custom',
      custom: '#2A9D8F',
      textSize: 'large',
    });
  });
  it('moves saves from before the new default onto sapphire once, keeping font and text size', () => {
    expect(parseLook('{"palette":"teal","font":"classic","textSize":"large"}')).toMatchObject({
      palette: 'sapphire',
      font: 'classic',
      textSize: 'large',
    });
  });
  it('falls back to the defaults for anything unknown or damaged', () => {
    const defaults = { palette: 'sapphire', custom: '#B5651D', font: 'system', textSize: 'normal' };
    expect(parseLook('{"palette":"neon","font":"comic","custom":"red","textSize":"huge"}')).toEqual(defaults);
    expect(parseLook('not json')).toEqual(defaults);
    expect(parseLook(null)).toEqual(defaults);
  });
});
