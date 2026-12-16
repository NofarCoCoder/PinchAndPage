import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Typography } from '@/theme';
import { LanguageCorner } from '@/features/settings';

import { styles } from './AuthShell.styles';
/** Wide enough to lay the book open: cover and page side by side. */
const OPEN_BOOK_MIN_WIDTH = 900;

/**
 * Cover photos, free under the Unsplash License and loaded from Unsplash's own
 * image servers (sized for the screen, so they stay light).
 */
const PHOTOS = {
  // Maite Paternain, unsplash.com/@maite_paternain
  flour: { id: 'photo-1732565649629-eb4932a1ec09', position: { top: '38%', left: '50%' } },
  // Panos Katsigiannis, unsplash.com/@panos_kats
  kitchen: { id: 'photo-1720694025145-6f05b62fa334', position: { top: '45%', left: '78%' } },
} as const;
export type AuthPhoto = keyof typeof PHOTOS;

function photoUrl(id: string, width: number): string {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&q=70&w=${width}`;
}

/** A CSS gradient as a style (the web and React Native name the property differently). */
function gradient(css: string): ViewStyle {
  return (Platform.OS === 'web' ? { backgroundImage: css } : { experimental_backgroundImage: css }) as ViewStyle;
}

// A light shade, deeper at the edges, so the photo reads as a printed plate.
const SHADE = gradient(
  'linear-gradient(180deg, rgba(23,26,38,0.28) 0%, rgba(23,26,38,0.04) 35%, rgba(23,26,38,0.04) 65%, rgba(23,26,38,0.32) 100%)'
);

/**
 * Height of the photo band on a phone: smaller on shorter screens, and none on
 * the shortest (iPhone SE size), so the whole form fits without scrolling.
 */
export function bandHeight(screenHeight: number): number {
  if (screenHeight < 700) return 0;
  return Math.round(Math.min(230, Math.max(96, screenHeight * 0.26 - 40)));
}

/**
 * The sign-in and sign-up screens as an open cookbook, sized to the window so
 * nothing needs scrolling. On a computer the
 * sapphire inside cover sits beside an ivory page that holds the form (in
 * Hebrew the book opens the other way). On a phone the cover is a band at the
 * top and the form is the page below it.
 */
export function AuthShell({ children, photo = 'flour' }: { children: ReactNode; photo?: AuthPhoto }) {
  const { width, height } = useWindowDimensions();
  const open = width >= OPEN_BOOK_MIN_WIDTH;
  // The book fits the window, so nothing needs scrolling (the scroll view stays
  // only for very small windows and the on-screen keyboard).
  const bookHeight = Math.min(660, height - 2 * Typography.spacing.lg);
  const band = bandHeight(height);
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.safeArea} edges={open ? undefined : ['bottom', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.fill}>
        <ScrollView
          contentContainerStyle={open ? styles.table : [styles.column, band === 0 && styles.columnCentered]}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {open ? (
            <View style={[styles.book, { height: bookHeight }]} testID="auth-open-book">
              <Cover open photo={photo} />
              <View style={styles.page}>
                <Gutter />
                <View style={styles.pageInner}>{children}</View>
              </View>
            </View>
          ) : (
            <>
              {band > 0 ? <Cover open={false} photo={photo} height={band} /> : null}
              {/* Without the band, the page starts below the language drop-down. */}
              <View style={[styles.phonePage, band === 0 && { paddingTop: insets.top + 56 }]}>{children}</View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <LanguageCorner />
    </SafeAreaView>
  );
}

/** The inside cover: just the photo, a soft shade and a champagne double frame. */
function Cover({ open, photo, height }: { open: boolean; photo: AuthPhoto; height?: number }) {
  const { width } = useWindowDimensions();
  const image = PHOTOS[photo];
  // Twice the shown width for sharp screens, in steps of 200 px so the cache is reused, at most 1200 px.
  const imageWidth = Math.min(1200, Math.round(((open ? width / 2 : width) * 2) / 200) * 200 || 800);
  return (
    <View style={open ? styles.cover : [styles.coverBand, { minHeight: height }]} testID="auth-cover" accessible={false}>
      <Image
        source={{ uri: photoUrl(image.id, imageWidth) }}
        style={styles.photo}
        contentFit="cover"
        contentPosition={image.position}
        transition={250}
        priority="high"
        cachePolicy="disk"
        accessibilityIgnoresInvertColors
      />
      <View pointerEvents="none" style={[styles.tint, SHADE]} />
      <View pointerEvents="none" style={[styles.frame, open ? styles.frameOuter : styles.bandFrameOuter]} />
      <View pointerEvents="none" style={[styles.frame, open ? styles.frameInner : styles.bandFrameInner]} />
    </View>
  );
}

/** The shadow where the page meets the binding. */
function Gutter() {
  return (
    <View pointerEvents="none" style={styles.gutter}>
      {[0.14, 0.08, 0.045, 0.02].map((opacity) => (
        <View key={opacity} style={[styles.gutterStrip, { opacity }]} />
      ))}
    </View>
  );
}
