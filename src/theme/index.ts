import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import { Fonts, getActiveFont, headingWeight } from './fonts';
import { contrast, hexToHsl, hslToHex, mix, shiftUntil } from './colorMath';

export { Fonts, useAppFonts, FONT_IDS, DEFAULT_FONT, getActiveFont, setActiveFont, FontChoices } from './fonts';
export type { FontId } from './fonts';

/**
 * Theme tokens, following Apple's Human Interface Guidelines: the iOS system
 * colors (grouped-grey background, white cells, system blue for anything you
 * can press, opaque separators) in light and dark. Champagne, ivory and the
 * paper colors stay for the cookbook itself (covers, the contents page and the
 * book reader), which is content rather than interface. Token names are shared
 * with src/global.css.
 *
 * `Colors` always answers with the active scheme; styles made with
 * `themedStyles` switch too.
 */

const LightColors = {
  // Pages and text
  paper: '#F2F2F7',          // systemGroupedBackground
  ink: '#000000',            // label
  accent: '#007AFF',         // systemBlue: actions, links, current step
  accentSoft: '#E5F1FF',     // systemBlue at 10%: selected rows, tinted fills
  accentDeep: '#0062CC',
  onAccent: '#FFFFFF',       // Text and icons on accent fills
  onDeep: '#FFFFFF',         // Text and icons on accentDeep, the error red and dark surfaces     // Deep blue behind white lettering (menu header, badges)
  muted: '#6C6C70',          // secondaryLabel (opaque, readable)
  border: '#C6C6C8',         // opaqueSeparator

  // Feedback
  success: '#248A3D',        // systemGreen, accessible
  successSoft: '#E4F6E9',
  error: '#D70015',          // systemRed, accessible
  errorSoft: '#FFECEB',
  errorBorder: '#FFB4AE',
  successBorder: '#A8DDB6',

  // Buttons and surfaces
  buttonPrimary: '#0062CC',  // systemBlue, pressed
  buttonSecondary: '#E5F1FF', // Tinted button fill
  surface: '#E5E5EA',        // systemGray5: unselected controls, field fills
  raised: '#FFFFFF',         // secondarySystemGroupedBackground: cells and cards
  thumb: '#FFFFFF',          // The selected segment of a segmented control
  fill: 'rgba(118, 118, 128, 0.12)', // tertiarySystemFill: text boxes, search, grey buttons
  bar: 'rgba(249, 249, 249, 0.72)',  // Translucent tab bar
  glass: 'rgba(255, 255, 255, 0.68)',   // Frosted cells and cards: the wash shows through
  glassStrong: 'rgba(255, 255, 255, 0.9)', // Frosted menus and floating panels
  glassBorder: 'rgba(255, 255, 255, 0.8)', // The bright hairline on a glass edge
  wash: 'radial-gradient(ellipse 140% 60% at 100% 0%, rgba(0, 122, 255, 0.16) 0%, rgba(0, 122, 255, 0) 70%), radial-gradient(ellipse 120% 55% at 0% 100%, rgba(194, 161, 107, 0.20) 0%, rgba(194, 161, 107, 0) 70%)', // Soft accent and champagne glows behind every screen
  glow: 'rgba(0, 122, 255, 0.30)', // Colored shadow under accent buttons
  switchOn: '#34C759',       // systemGreen switches
  star: '#FF9500',           // systemOrange: ratings and favorites stars
  night: '#1C1C1E',          // Surfaces that stay dark in both schemes (book reader table, timer dock)

  // Book pages (contents page, book reader)
  page: '#FAF7EF',           // Uncoated paper
  pageEdge: '#E6E0D1',       // Page edges and the gutter

  // The cookbook's own details
  champagne: '#C2A16B',      // Frames and rules on covers and book pages
  ivory: '#F6F0E2',          // Titles stamped on cloth covers; light marks on photos

  // Notices (offline banner, gentle warnings)
  notice: '#FFF6DB',
  noticeBorder: '#F5D77A',
  noticeInk: '#7A5900',
};

export type ColorPalette = typeof LightColors;

const DarkColors: ColorPalette = {
  paper: '#000000',
  ink: '#FFFFFF',
  accent: '#0A84FF',
  accentSoft: '#0A2540',
  accentDeep: '#0A60D0',
  onAccent: '#FFFFFF',
  onDeep: '#FFFFFF',
  muted: '#98989F',
  border: '#38383A',

  success: '#30D158',
  successSoft: '#0E2A17',
  error: '#FF453A',
  errorSoft: '#3A1513',
  errorBorder: '#6E2520',
  successBorder: '#1F5A2E',

  buttonPrimary: '#0066D6',
  buttonSecondary: '#0F2A47',
  surface: '#2C2C2E',
  raised: '#1C1C1E',
  thumb: '#636366',
  fill: 'rgba(118, 118, 128, 0.24)',
  bar: 'rgba(22, 22, 23, 0.72)',
  glass: 'rgba(28, 28, 30, 0.62)',
  glassStrong: 'rgba(28, 28, 30, 0.9)',
  glassBorder: 'rgba(255, 255, 255, 0.09)',
  wash: 'radial-gradient(ellipse 140% 60% at 100% 0%, rgba(10, 132, 255, 0.22) 0%, rgba(10, 132, 255, 0) 70%), radial-gradient(ellipse 120% 55% at 0% 100%, rgba(205, 174, 121, 0.10) 0%, rgba(205, 174, 121, 0) 70%)',
  glow: 'rgba(10, 132, 255, 0.35)',
  switchOn: '#30D158',
  star: '#FF9F0A',
  night: '#0B0B0C',

  page: '#201F1C',
  pageEdge: '#36332D',

  champagne: '#CDAE79',
  ivory: '#F6F0E2',

  notice: '#2A2410',
  noticeBorder: '#5E4E1A',
  noticeInk: '#FFD966',
};

export type ColorScheme = 'light' | 'dark';

/**
 * Color themes people can pick in Settings. Each one keeps the shared feedback,
 * notice and book-paper colors and changes the page, text, accent and fills,
 * in light and in dark. "blue" is Apple's system palette and the default.
 */
export const PALETTE_IDS = ['blue', 'sapphire', 'olive', 'terracotta', 'plum', 'teal'] as const;
/** A ready-made theme, or 'custom': built from any color picked on the color wheel. */
export type PaletteId = (typeof PALETTE_IDS)[number] | 'custom';
export const DEFAULT_CUSTOM_COLOR = '#B5651D';
// Deep sapphire: the app's own colour, used until someone picks another theme.
export const DEFAULT_PALETTE: PaletteId = 'sapphire';

type Core = Pick<
  ColorPalette,
  'paper' | 'ink' | 'accent' | 'accentSoft' | 'accentDeep' | 'onAccent' | 'muted' | 'border' | 'buttonPrimary' | 'buttonSecondary' | 'surface' | 'raised' | 'thumb'
>;

function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function build(base: ColorPalette, core: Core, dark: boolean): ColorPalette {
  const glow = (alpha: number, hex: string) => rgba(hex, alpha);
  return {
    ...base,
    ...core,
    fill: rgba(core.muted, dark ? 0.24 : 0.12),
    bar: rgba(core.raised, 0.72),
    glass: rgba(core.raised, dark ? 0.62 : 0.68),
    glassStrong: rgba(core.raised, 0.9),
    glassBorder: dark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.8)',
    wash: dark
      ? `radial-gradient(ellipse 140% 60% at 100% 0%, ${glow(0.22, core.accent)} 0%, ${glow(0, core.accent)} 70%), radial-gradient(ellipse 120% 55% at 0% 100%, ${glow(0.1, base.champagne)} 0%, ${glow(0, base.champagne)} 70%)`
      : `radial-gradient(ellipse 140% 60% at 100% 0%, ${glow(0.16, core.accent)} 0%, ${glow(0, core.accent)} 70%), radial-gradient(ellipse 120% 55% at 0% 100%, ${glow(0.2, base.champagne)} 0%, ${glow(0, base.champagne)} 70%)`,
    glow: rgba(core.accent, dark ? 0.35 : 0.3),
  };
}

/**
 * A whole theme from one color: the color itself (made darker or lighter until
 * text on it and links on cards are easy to read), a page faintly tinted with
 * it, and matching ink, hairlines and fills, in light and in dark.
 */
export function customCores(color: string): Record<ColorScheme, Core> {
  const { h, s } = hexToHsl(color);
  const sat = Math.max(8, Math.min(s, 85));
  const tint = Math.min(sat, 30) * 0.6;
  const base = { h, s: sat, l: 50 };

  const lightAccent = shiftUntil({ ...base, l: Math.min(hexToHsl(color).l, 50) }, -2, (hex) => contrast('#FFFFFF', hex) >= 4.6);
  const lightDeep = shiftUntil(hexToHsl(lightAccent), -2, (hex) => contrast('#FFFFFF', hex) >= 7);
  const light: Core = {
    paper: hslToHex({ h, s: tint, l: 96 }),
    ink: hslToHex({ h, s: tint, l: 9 }),
    accent: lightAccent,
    accentSoft: mix(lightAccent, '#FFFFFF', 0.11),
    accentDeep: lightDeep,
    onAccent: '#FFFFFF',
    muted: hslToHex({ h, s: Math.min(tint, 10), l: 40 }),
    border: hslToHex({ h, s: tint, l: 86 }),
    buttonPrimary: lightDeep,
    buttonSecondary: mix(lightAccent, '#FFFFFF', 0.11),
    surface: hslToHex({ h, s: tint, l: 90 }),
    raised: '#FFFFFF',
    thumb: '#FFFFFF',
  };

  const darkPaper = hslToHex({ h, s: tint, l: 5 });
  const darkRaised = hslToHex({ h, s: tint * 0.8, l: 10 });
  const darkAccent = shiftUntil({ ...base, l: Math.max(hexToHsl(color).l, 55) }, 2, (hex) => contrast(hex, darkRaised) >= 5);
  const onDark = contrast('#FFFFFF', darkAccent) >= 4.5 ? '#FFFFFF' : hslToHex({ h, s: tint, l: 7 });
  const darkDeep = shiftUntil({ ...base, l: 40 }, -2, (hex) => contrast('#FFFFFF', hex) >= 4.6);
  const dark: Core = {
    paper: darkPaper,
    ink: hslToHex({ h, s: tint * 0.5, l: 94 }),
    accent: darkAccent,
    accentSoft: mix(darkAccent, darkPaper, 0.18),
    accentDeep: darkDeep,
    onAccent: onDark,
    muted: hslToHex({ h, s: Math.min(tint, 10), l: 64 }),
    border: hslToHex({ h, s: tint * 0.6, l: 20 }),
    buttonPrimary: shiftUntil(hexToHsl(darkAccent), -2, (hex) => hex !== darkAccent),
    buttonSecondary: mix(darkAccent, darkPaper, 0.18),
    surface: hslToHex({ h, s: tint * 0.6, l: 17 }),
    raised: darkRaised,
    thumb: hslToHex({ h, s: tint * 0.5, l: 36 }),
  };
  return { light, dark };
}

const CORES: Record<Exclude<PaletteId, 'blue' | 'custom'>, Record<ColorScheme, Core>> = {
  // The earlier look: porcelain, blue-black ink and deep sapphire.
  sapphire: {
    light: { paper: '#F5F5F2', ink: '#171A26', accent: '#263B73', accentSoft: '#E3E8F4', accentDeep: '#263B73', onAccent: '#FFFFFF', muted: '#686C78', border: '#E1E1DC', buttonPrimary: '#1C2D5A', buttonSecondary: '#E3E8F4', surface: '#E8E8E3', raised: '#FFFFFF', thumb: '#FFFFFF' },
    dark: { paper: '#11131A', ink: '#ECE9E1', accent: '#86A0E8', accentSoft: '#1F2740', accentDeep: '#2A3F7A', onAccent: '#0E1322', muted: '#9A9EAA', border: '#2A2E3A', buttonPrimary: '#6F8BD8', buttonSecondary: '#1F2740', surface: '#232733', raised: '#191C25', thumb: '#3A3F4E' },
  },
  // Warm linen and a deep olive green.
  olive: {
    light: { paper: '#F4F2EC', ink: '#1E1F1A', accent: '#4F5D2A', accentSoft: '#E7EBDA', accentDeep: '#3F4A21', onAccent: '#FFFFFF', muted: '#67685E', border: '#DAD7CC', buttonPrimary: '#3F4A21', buttonSecondary: '#E7EBDA', surface: '#E6E3D9', raised: '#FFFFFF', thumb: '#FFFFFF' },
    dark: { paper: '#12130F', ink: '#EFEDE5', accent: '#AEC173', accentSoft: '#262B18', accentDeep: '#4F5D2A', onAccent: '#151809', muted: '#A2A396', border: '#30322A', buttonPrimary: '#97AA5E', buttonSecondary: '#262B18', surface: '#2A2B24', raised: '#1C1D18', thumb: '#46483D' },
  },
  // Clay pots and warm stone.
  terracotta: {
    light: { paper: '#F7F2EE', ink: '#2A1E19', accent: '#A84B24', accentSoft: '#F6E3DA', accentDeep: '#8A3B1B', onAccent: '#FFFFFF', muted: '#74645C', border: '#E6DAD2', buttonPrimary: '#8A3B1B', buttonSecondary: '#F6E3DA', surface: '#EDE4DE', raised: '#FFFFFF', thumb: '#FFFFFF' },
    dark: { paper: '#140E0B', ink: '#F3EAE4', accent: '#EE936B', accentSoft: '#3A1F14', accentDeep: '#A84B24', onAccent: '#24100A', muted: '#AE9D94', border: '#37291F', buttonPrimary: '#D97E57', buttonSecondary: '#3A1F14', surface: '#2E231E', raised: '#1E1612', thumb: '#4D3E36' },
  },
  // Aubergine and soft lilac grey.
  plum: {
    light: { paper: '#F6F3F7', ink: '#221A25', accent: '#6B3A75', accentSoft: '#EFE4F1', accentDeep: '#55295E', onAccent: '#FFFFFF', muted: '#6C6270', border: '#E2DBE5', buttonPrimary: '#55295E', buttonSecondary: '#EFE4F1', surface: '#EAE4EC', raised: '#FFFFFF', thumb: '#FFFFFF' },
    dark: { paper: '#120E13', ink: '#F1EBF3', accent: '#CFA2D9', accentSoft: '#33203A', accentDeep: '#6B3A75', onAccent: '#211326', muted: '#A99FAD', border: '#33293A', buttonPrimary: '#B98BC4', buttonSecondary: '#33203A', surface: '#2B2330', raised: '#1D1720', thumb: '#4A3F50' },
  },
  // Sea glass and deep teal.
  teal: {
    light: { paper: '#F1F5F4', ink: '#142120', accent: '#1D6B66', accentSoft: '#DDEEEC', accentDeep: '#14524E', onAccent: '#FFFFFF', muted: '#5B6A68', border: '#D5E0DE', buttonPrimary: '#14524E', buttonSecondary: '#DDEEEC', surface: '#E1EAE8', raised: '#FFFFFF', thumb: '#FFFFFF' },
    dark: { paper: '#0B1211', ink: '#E7F1EF', accent: '#67C7BE', accentSoft: '#12302D', accentDeep: '#1D6B66', onAccent: '#062220', muted: '#93A6A3', border: '#24322F', buttonPrimary: '#4FB2A9', buttonSecondary: '#12302D', surface: '#1E2A28', raised: '#141D1C', thumb: '#3A4A47' },
  },
};

let activeScheme: ColorScheme = 'light';
let activePalette: PaletteId = DEFAULT_PALETTE;
let activeCustom = DEFAULT_CUSTOM_COLOR;

/** Both schemes of a theme made from one color (cached per color). */
const customCache = new Map<string, Record<ColorScheme, ColorPalette>>();
export function customPalette(color: string): Record<ColorScheme, ColorPalette> {
  let palette = customCache.get(color);
  if (!palette) {
    const cores = customCores(color);
    palette = { light: build(LightColors, cores.light, false), dark: build(DarkColors, cores.dark, true) };
    customCache.set(color, palette);
  }
  return palette;
}

export const ThemePalettes = {
  blue: { light: LightColors, dark: DarkColors },
  ...(Object.fromEntries(
    Object.entries(CORES).map(([id, core]) => [
      id,
      { light: build(LightColors, core.light, false), dark: build(DarkColors, core.dark, true) },
    ]),
  ) as Record<Exclude<PaletteId, 'blue' | 'custom'>, Record<ColorScheme, ColorPalette>>),
  /** The theme made from the color picked on the wheel. */
  get custom() {
    return customPalette(activeCustom);
  },
} as Record<PaletteId, Record<ColorScheme, ColorPalette>>;

/** The light and dark versions of the active color theme. */
export const Palettes = {} as Record<ColorScheme, ColorPalette>;
for (const scheme of ['light', 'dark'] as const) {
  Object.defineProperty(Palettes, scheme, { enumerable: true, get: () => ThemePalettes[activePalette][scheme] });
}

/** The scheme the app is drawn in. Set by the root layout before it renders the screens. */
export function getActiveScheme(): ColorScheme {
  return activeScheme;
}
export function setActiveScheme(scheme: ColorScheme): void {
  activeScheme = scheme;
}

/** The color theme the app is drawn in. Set by the root layout from Settings. */
export function getActivePalette(): PaletteId {
  return activePalette;
}
export function setActivePalette(id: PaletteId): void {
  activePalette = id;
}

/** The color picked on the wheel (used when the theme is 'custom'). */
export function getActiveCustomColor(): string {
  return activeCustom;
}
export function setActiveCustomColor(color: string): void {
  activeCustom = color;
}

/** Colors of the active theme and scheme. Read them while rendering, not once at start-up. */
export const Colors = {} as ColorPalette;
for (const key of Object.keys(LightColors) as (keyof ColorPalette)[]) {
  Object.defineProperty(Colors, key, { enumerable: true, get: () => ThemePalettes[activePalette][activeScheme][key] });
}

/**
 * The soft glows behind a full screen. Use it on screen roots together with
 * `backgroundColor: Colors.paper`.
 */
export function wash(colors: ColorPalette): ViewStyle {
  return (Platform.OS === 'web'
    ? { backgroundImage: colors.wash }
    : { experimental_backgroundImage: colors.wash }) as ViewStyle;
}

/**
 * Frosted glass for cells and cards: translucent, with a blur behind it where
 * the platform has one (the web). `strong` is for menus and floating panels.
 */
export function glass(colors: ColorPalette, strong = false): ViewStyle {
  return {
    backgroundColor: strong ? colors.glassStrong : colors.glass,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(24px) saturate(180%)' } as object) : null),
  };
}

/**
 * A glossy finish for solid accent surfaces (main buttons, the add-a-recipe
 * row): light falling from the top, a fine bright edge and a soft colored glow.
 */
export function sheen(colors: ColorPalette): ViewStyle {
  const light = 'linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0) 55%)';
  return {
    ...((Platform.OS === 'web' ? { backgroundImage: light } : { experimental_backgroundImage: light }) as ViewStyle),
    boxShadow: `inset 0px 1px 0px rgba(255, 255, 255, 0.28), 0px 8px 22px ${colors.glow}`,
  };
}

/** Cloth colors for cookbook covers: sapphire, burgundy, forest, plum, charcoal. */
export const CoverColors = ['#263B73', '#6B2233', '#234A3A', '#47305A', '#2E3138'];

export type ShadowSet = { soft: string; book: string };

/** CSS box-shadow strings (React Native's boxShadow style and the web), per scheme. */
const ShadowSets: Record<ColorScheme, ShadowSet> = {
  light: {
    /** Glass cards float a little: a fine contact shadow and a wide, faint one. */
    soft: '0px 1px 1px rgba(16, 18, 27, 0.04), 0px 10px 30px rgba(16, 18, 27, 0.07)',
    /** Books on the shelf: a little more depth. */
    book: '0px 2px 4px rgba(23, 26, 38, 0.10), 0px 14px 30px rgba(23, 26, 38, 0.14)',
  },
  dark: {
    soft: '0px 1px 1px rgba(0, 0, 0, 0.3), 0px 12px 32px rgba(0, 0, 0, 0.35)',
    book: '0px 2px 4px rgba(0, 0, 0, 0.45), 0px 14px 30px rgba(0, 0, 0, 0.45)',
  },
};

export const Shadows = {} as ShadowSet;
for (const key of ['soft', 'book'] as const) {
  Object.defineProperty(Shadows, key, { enumerable: true, get: () => ShadowSets[activeScheme][key] });
}

/**
 * Styles that follow the color scheme. Write them like StyleSheet.create, as a
 * function of the palette (and shadows); both versions are made once, and
 * `styles.x` returns the one for the active scheme.
 */
type StyleObject = Parameters<typeof StyleSheet.create>[0];

export function themedStyles<T extends StyleObject>(
  factory: (colors: ColorPalette, shadows: ShadowSet) => T
): Readonly<T> {
  // One sheet per theme, scheme and font, made the first time it's needed.
  const sheets = new Map<string, T>();
  const current = (): T => {
    const key = `${activePalette === 'custom' ? activeCustom : activePalette}/${activeScheme}/${getActiveFont()}`;
    let sheet = sheets.get(key);
    if (!sheet) {
      sheet = StyleSheet.create(factory(ThemePalettes[activePalette][activeScheme], ShadowSets[activeScheme])) as T;
      sheets.set(key, sheet);
    }
    return sheet;
  };
  return new Proxy({} as Readonly<T>, {
    get: (_target, key) => (current() as Record<string | symbol, unknown>)[key],
    has: (_target, key) => key in current(),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_target, key) => ({
      enumerable: true,
      configurable: true,
      value: (current() as Record<string | symbol, unknown>)[key],
    }),
  });
}

export const Typography = {
  // The font chosen in Settings (the system font by default: SF Pro / SF Hebrew
  // on Apple devices). The book serif is kept for the cookbook itself.
  get heading() {
    return Fonts.heading;
  },
  get headingSemi() {
    return Fonts.heading;
  },
  serif: Fonts.serif,
  get body() {
    return Fonts.body;
  },
  get bodyMedium() {
    return Fonts.body;
  },
  get bodySemi() {
    return Fonts.body;
  },
  get bodyBold() {
    return Fonts.body;
  },
  /** How heavy headings are in the active font (book serifs look best lighter). */
  get headingWeight() {
    return headingWeight();
  },

  // iOS text styles: Large Title 34, Title 2 22, Headline 17, Body 17,
  // Callout 16, Subheadline 15, Footnote 13.
  sizes: {
    h1: 34,
    h2: 22,
    h3: 17,
    bodyLarge: 17,
    bodyMedium: 16,
    bodySmall: 15,
    caption: 13,
  },

  // Spacing (numeric for React Native compatibility)
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  
  // Corners
  radius: {
    sm: 8,
    md: 14,
    lg: 20,
    pill: 999,
  },

  // Touch Targets
  minTap: 44, // Standard minimum hit area
};

/**
 * Accessibility Helper:
 * Ensuring 44pt (approx 44px) targets for all interactive elements.
 */
export const isTouchTargetValid = (width: number, height: number) => {
  return width >= Typography.minTap && height >= Typography.minTap;
};
