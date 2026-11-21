/**
 * className-enabled primitives (NativeWind v5 / react-native-css).
 * Use these when styling with Tailwind classes; colors come from the
 * "Decorated Book" tokens in src/global.css (bg-paper, text-ink, border-accent…).
 */
import React from 'react';
import {
  Pressable as RNPressable,
  ScrollView as RNScrollView,
  Text as RNText,
  View as RNView,
} from 'react-native';
import { useCssElement } from 'react-native-css';

// react-native-css's generic mapping type is too deep for TypeScript 6 on some
// components (TS2590). The public props below stay fully typed.
const styled = useCssElement as unknown as (
  component: React.ComponentType<any>,
  props: object,
  mapping: Record<string, string>
) => React.ReactElement;

export type ViewProps = React.ComponentProps<typeof RNView> & { className?: string };
export const View = (props: ViewProps) => {
  return styled(RNView, props, { className: 'style' });
};
View.displayName = 'CSS(View)';

export type TextProps = React.ComponentProps<typeof RNText> & { className?: string };
export const Text = (props: TextProps) => {
  return styled(RNText, props, { className: 'style' });
};
Text.displayName = 'CSS(Text)';

export type PressableProps = React.ComponentProps<typeof RNPressable> & { className?: string };
export const Pressable = (props: PressableProps) => {
  return styled(RNPressable, props, { className: 'style' });
};
Pressable.displayName = 'CSS(Pressable)';

export type ScrollViewProps = React.ComponentProps<typeof RNScrollView> & {
  className?: string;
  contentContainerClassName?: string;
};
export const ScrollView = (props: ScrollViewProps) => {
  return styled(RNScrollView, props, {
    className: 'style',
    contentContainerClassName: 'contentContainerStyle',
  });
};
ScrollView.displayName = 'CSS(ScrollView)';
