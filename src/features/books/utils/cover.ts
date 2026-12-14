import { isLoaded } from 'expo-font';
import { Colors, CoverColors, Fonts } from '@/theme';
import type { Book, CoverFont, CoverPhotoLayout, CoverStyle } from '@/shared/types';

/**
 * Cloth colors to choose from: the five house jewel tones, then warmer and
 * lighter ones. Light cloths get ink-colored lettering instead of ivory.
 */
export const COVER_SWATCHES: string[] = [
  ...CoverColors,
  '#8A3B22', // terracotta
  '#9C7424', // mustard
  '#A9606C', // dusty rose
  '#3B6A86', // lake blue
  '#6E7B4E', // olive
  '#EFE5D0', // linen
  '#D9DCE6', // mist
];

/** The family behind each cover font choice. */
export const COVER_FONT_FAMILY: Record<CoverFont, string> = {
  classic: Fonts.serif,
  modern: 'Assistant',
  elegant: Fonts.elegant,
  handwritten: Fonts.handwritten,
  bold: Fonts.bold,
};

/** Fonts draw at different sizes; these keep titles visually even. */
const FONT_SCALE: Record<CoverFont, number> = { classic: 1, modern: 1, elegant: 1.08, handwritten: 1.45, bold: 0.95 };
const FONT_WEIGHT: Record<CoverFont, '400' | '500' | '700'> = {
  classic: '500',
  modern: '700',
  elegant: '400',
  handwritten: '700',
  bold: '400',
};

export function coverFontStyle(font: CoverFont, size: number) {
  const fontSize = Math.round(size * FONT_SCALE[font]);
  return {
    // Cover fonts load in the background; until one is ready the book serif stands in.
    fontFamily: isLoaded(COVER_FONT_FAMILY[font]) ? COVER_FONT_FAMILY[font] : Fonts.serif,
    fontWeight: FONT_WEIGHT[font],
    fontSize,
    lineHeight: Math.round(fontSize * (font === 'handwritten' ? 1.05 : 1.2)),
  };
}

/** A stable cloth color for a cookbook nobody has chosen a color for. */
export function defaultClothFor(book: Pick<Book, 'id' | 'title'>): string {
  let hash = 0;
  for (const char of book.id + book.title) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return CoverColors[hash % CoverColors.length];
}

/** Whether a color is light enough to need dark lettering. */
export function isLightColor(hex: string): boolean {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  // Relative luminance (sRGB, approximate).
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
}

export interface ResolvedCover {
  color: string;
  font: CoverFont;
  /** How the photo sits, or null without a photo. */
  photo: CoverPhotoLayout | null;
  text?: string;
  /** Title (and text) drawn on the cover itself. */
  titleOnCover: boolean;
  /** Lettering color on the cloth. */
  ink: string;
  /** Frame and rule color on the cloth. */
  trim: string;
}

/**
 * Fills in a cover's design. Old covers keep their look: a photo with no saved
 * design is a whole-cover photo with the title underneath.
 */
export function resolveCover(book: Pick<Book, 'id' | 'title' | 'coverImageUrl' | 'coverStyle'>): ResolvedCover {
  const style: CoverStyle = book.coverStyle ?? {};
  const color = style.color ?? defaultClothFor(book);
  const light = isLightColor(color);
  const photo = book.coverImageUrl ? (style.photo ?? 'full') : null;
  return {
    color,
    font: style.font ?? 'classic',
    photo,
    text: style.text?.trim() || undefined,
    titleOnCover: photo !== 'full' || style.titleOnPhoto === true,
    ink: light ? Colors.ink : Colors.ivory,
    trim: light ? '#9C7F4E' : Colors.champagne,
  };
}
