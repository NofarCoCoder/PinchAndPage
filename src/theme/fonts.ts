import { useFonts, type FontFamilyDefinition } from 'expo-font';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_500Medium } from '@expo-google-fonts/source-sans-3/500Medium';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
import { SourceSans3_700Bold } from '@expo-google-fonts/source-sans-3/700Bold';

/**
 * Each family is loaded once with all its faces so `fontWeight` selects the
 * right cut on Android and iOS instead of falling back to a system font.
 */
const appFontFamilies: FontFamilyDefinition[] = [
  {
    fontFamily: 'Fraunces',
    fontDefinitions: [
      { path: Fraunces_600SemiBold, weight: 600 },
      { path: Fraunces_700Bold, weight: 700 },
    ],
  },
  {
    fontFamily: 'SourceSans3',
    fontDefinitions: [
      { path: SourceSans3_400Regular, weight: 400 },
      { path: SourceSans3_500Medium, weight: 500 },
      { path: SourceSans3_600SemiBold, weight: 600 },
      { path: SourceSans3_700Bold, weight: 700 },
    ],
  },
];

export const Fonts = {
  heading: 'Fraunces',
  body: 'SourceSans3',
} as const;

export function useAppFonts() {
  return useFonts(appFontFamilies);
}
