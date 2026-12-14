import { StyleSheet, useWindowDimensions, type TextStyle, type StyleProp } from 'react-native';
import { TEXT_SIZES, useLook } from './look';

/** Tablets (iPad, large Android tablets): the shorter side is at least 600 points. */
export const TABLET_MIN_SIDE = 600;
/** How much bigger text is on a tablet, read from across the kitchen counter. */
export const TABLET_TEXT_SCALE = 1.2;

export function textScaleFor(width: number, height: number): number {
  return Math.min(width, height) >= TABLET_MIN_SIDE ? TABLET_TEXT_SCALE : 1;
}

/**
 * 1 on phones, 1.2 on tablets (follows window size: split view, Stage Manager),
 * times the text size picked under View.
 */
export function useTextScale(): number {
  const { width, height } = useWindowDimensions();
  const { textSize } = useLook();
  return textScaleFor(width, height) * TEXT_SIZES[textSize];
}

/** The style with its font size and line height multiplied (unchanged at scale 1). */
export function scaleTextStyle(style: StyleProp<TextStyle>, scale: number): StyleProp<TextStyle> {
  if (scale === 1) return style;
  const flat = StyleSheet.flatten(style) ?? {};
  const scaled: { fontSize?: number; lineHeight?: number } = {};
  if (typeof flat.fontSize === 'number') scaled.fontSize = Math.round(flat.fontSize * scale);
  if (typeof flat.lineHeight === 'number') scaled.lineHeight = Math.round(flat.lineHeight * scale);
  return [style, scaled as TextStyle];
}
