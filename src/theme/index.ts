/**
 * Theme tokens for the "Decorated Book" aesthetic.
 * Focused on warm paper tones and high-legibility typography.
 */

import { Fonts } from './fonts';

export { Fonts, useAppFonts } from './fonts';

export const Colors = {
  // Backgrounds
  paper: '#FDFBE7',       // Warm, slightly off-white paper
  ink: '#1C1917',           // Deep, near-black for text
  accent: '#991B1B',        // Rich red for interactive elements/highlights
  
  // UI Elements
  border: '#D6D3D1',        // Soft grey for dividers/borders
  muted: '#78716C',         // Less prominent text
  success: '#15803d',
  error: '#DC2626',
  
  // Interactive
  buttonPrimary: '#7F1D1D', // Darker red/brown
  buttonSecondary: '#E7DACA', // Warm parchment
  surface: '#F5F5F5',

  // Notices (offline banner, gentle warnings)
  notice: '#FEF3C7',
  noticeBorder: '#F59E0B',
  noticeInk: '#92400E',
};

export const Typography = {
  // Fraunces for display type, Source Sans 3 for UI and prose
  heading: Fonts.heading,
  headingSemi: Fonts.heading,
  body: Fonts.body,
  bodyMedium: Fonts.body,
  bodySemi: Fonts.body,
  bodyBold: Fonts.body,

  // Scales (numeric for React Native compatibility)
  sizes: {
    h1: 32,
    h2: 24,
    h3: 20,
    bodyLarge: 18,
    bodyMedium: 16,
    bodySmall: 14,
    caption: 12,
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
