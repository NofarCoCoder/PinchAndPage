import { Platform } from 'react-native';
import { useEffect, useState } from 'react';
import { isLoaded, loadAsync, type FontFamilyDefinition } from 'expo-font';
import { FrankRuhlLibre_500Medium } from '@expo-google-fonts/frank-ruhl-libre/500Medium';
import { FrankRuhlLibre_600SemiBold } from '@expo-google-fonts/frank-ruhl-libre/600SemiBold';
import { FrankRuhlLibre_700Bold } from '@expo-google-fonts/frank-ruhl-libre/700Bold';
import { Assistant_400Regular } from '@expo-google-fonts/assistant/400Regular';
import { Assistant_500Medium } from '@expo-google-fonts/assistant/500Medium';
import { Assistant_600SemiBold } from '@expo-google-fonts/assistant/600SemiBold';
import { Assistant_700Bold } from '@expo-google-fonts/assistant/700Bold';
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold';
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold';
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Bellefair_400Regular } from '@expo-google-fonts/bellefair/400Regular';
import { AmaticSC_700Bold } from '@expo-google-fonts/amatic-sc/700Bold';
import { SuezOne_400Regular } from '@expo-google-fonts/suez-one/400Regular';

/**
 * The interface uses the system font, as Apple's guidelines ask: SF Pro and SF
 * Hebrew on iPhone, iPad and Mac (React Native Web turns 'System' into the
 * system font stack), Roboto on Android, unless another font is picked in
 * Settings. Frank Ruhl Libre (a book serif drawn
 * for Hebrew and Latin) is kept for the cookbook itself: covers, the contents
 * page and the book reader. Assistant stays loaded for older saved styles.
 * Each family is loaded with all its faces so `fontWeight` picks the right cut.
 */
const appFontFamilies: FontFamilyDefinition[] = [
  {
    fontFamily: 'FrankRuhlLibre',
    fontDefinitions: [
      { path: FrankRuhlLibre_500Medium, weight: 500 },
      { path: FrankRuhlLibre_600SemiBold, weight: 600 },
      { path: FrankRuhlLibre_700Bold, weight: 700 },
    ],
  },
  {
    fontFamily: 'Assistant',
    fontDefinitions: [
      { path: Assistant_400Regular, weight: 400 },
      { path: Assistant_500Medium, weight: 500 },
      { path: Assistant_600SemiBold, weight: 600 },
      { path: Assistant_700Bold, weight: 700 },
    ],
  },
  {
    fontFamily: 'Rubik',
    fontDefinitions: [
      { path: Rubik_400Regular, weight: 400 },
      { path: Rubik_500Medium, weight: 500 },
      { path: Rubik_600SemiBold, weight: 600 },
      { path: Rubik_700Bold, weight: 700 },
    ],
  },
  {
    fontFamily: 'Fredoka',
    fontDefinitions: [
      { path: Fredoka_500Medium, weight: 500 },
      { path: Fredoka_600SemiBold, weight: 600 },
      { path: Fredoka_700Bold, weight: 700 },
    ],
  },
  // Cover fonts (all with Hebrew): elegant, handwritten and bold.
  { fontFamily: 'Bellefair', fontDefinitions: [{ path: Bellefair_400Regular, weight: 400 }] },
  { fontFamily: 'AmaticSC', fontDefinitions: [{ path: AmaticSC_700Bold, weight: 700 }] },
  { fontFamily: 'SuezOne', fontDefinitions: [{ path: SuezOne_400Regular, weight: 400 }] },
];

const SYSTEM = Platform.select({ android: 'sans-serif', default: 'System' }) as string;

/**
 * Fonts people can pick in Settings. Every one has Hebrew letters.
 * - system: SF Pro / SF Hebrew (Apple), Roboto (Android): the default
 * - modern: Rubik, slightly rounded and friendly
 * - clean: Assistant, light and airy
 * - classic: Frank Ruhl Libre book-serif titles over Assistant text
 * - playful: Fredoka titles over Rubik text
 */
export const FONT_IDS = ['system', 'modern', 'clean', 'classic', 'playful'] as const;
export type FontId = (typeof FONT_IDS)[number];
export const DEFAULT_FONT: FontId = 'system';

export const FontChoices: Record<FontId, { heading: string; body: string; headingWeight: '500' | '600' | '700' }> = {
  system: { heading: SYSTEM, body: SYSTEM, headingWeight: '700' },
  modern: { heading: 'Rubik', body: 'Rubik', headingWeight: '600' },
  clean: { heading: 'Assistant', body: 'Assistant', headingWeight: '700' },
  classic: { heading: 'FrankRuhlLibre', body: 'Assistant', headingWeight: '500' },
  playful: { heading: 'Fredoka', body: 'Rubik', headingWeight: '600' },
};

let activeFont: FontId = DEFAULT_FONT;
export function getActiveFont(): FontId {
  return activeFont;
}
export function setActiveFont(id: FontId): void {
  activeFont = id;
}
export function headingWeight(): '500' | '600' | '700' {
  return FontChoices[activeFont].headingWeight;
}

export const Fonts = {
  /** Titles in the chosen font. */
  get heading(): string {
    return FontChoices[activeFont].heading;
  },
  /** Everything else in the chosen font. */
  get body(): string {
    return FontChoices[activeFont].body;
  },
  serif: 'FrankRuhlLibre',
  elegant: 'Bellefair',
  handwritten: 'AmaticSC',
  bold: 'SuezOne',
};

/** The font families each choice needs; the book serif is always needed (covers, brand). */
const FAMILIES_FOR: Record<FontId, string[]> = {
  system: [],
  modern: ['Rubik'],
  clean: ['Assistant'],
  classic: ['Assistant'],
  playful: ['Fredoka', 'Rubik'],
};

/** Families needed before the first screen: the book serif and the chosen font. */
export function familiesToLoadFirst(font: FontId): FontFamilyDefinition[] {
  const names = new Set(['FrankRuhlLibre', ...FAMILIES_FOR[font]]);
  return appFontFamilies.filter((family) => names.has(family.fontFamily));
}

/**
 * Loads the fonts the first screen needs (the book serif and the chosen font)
 * and holds the splash only for those; the rest (other choices, cover fonts)
 * load in the background afterwards. On the website this cuts the fonts
 * downloaded before anything shows from about 2 MB to about 0.2 MB.
 */
export function useAppFonts(font: FontId): [boolean, Error | null] {
  const first = familiesToLoadFirst(font);
  const firstLoaded = () => first.every((family) => isLoaded(family.fontFamily));
  const [loadedFor, setLoadedFor] = useState<FontId | null>(() => (firstLoaded() ? font : null));
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    const firstFamilies = familiesToLoadFirst(font);
    loadAsync(firstFamilies)
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason : new Error(String(reason)));
      })
      .finally(() => {
        if (cancelled) return;
        setLoadedFor(font);
        // Everything else in the background, so a later choice or cover is ready when needed.
        const names = new Set(firstFamilies.map((family) => family.fontFamily));
        loadAsync(appFontFamilies.filter((family) => !names.has(family.fontFamily))).catch(() => undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [font]);

  return [loadedFor === font || firstLoaded(), error];
}
