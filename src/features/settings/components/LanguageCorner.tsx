import React from 'react';
import { I18nManager, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Typography, themedStyles } from '@/theme';
import { LanguageDropdown } from './LanguageDropdown';

/**
 * The small language drop-down on the sign-in screens: always in the top-right
 * corner of the screen, in both languages and on any screen size.
 */
export function LanguageCorner() {
  const insets = useSafeAreaInsets();
  // On a phone set to right-to-left, React Native swaps "left" and "right";
  // undo that so the switch stays on the physical right.
  const swapped = I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL;
  const side = Typography.spacing.lg + (swapped ? insets.left : insets.right);
  return (
    <View
      style={[
        styles.corner,
        { top: insets.top + Typography.spacing.md },
        swapped ? { left: side } : { right: side },
      ]}
    >
      {/* Left-to-right inside, so the list opens under the pill's right edge in Hebrew too. */}
      <View style={styles.ltr}>
        <LanguageDropdown compact />
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  corner: {
    position: 'absolute',
    zIndex: 2,
  },
  ltr: {
    direction: 'ltr',
    alignItems: 'flex-end',
  },
}));
