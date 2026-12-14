import React from 'react';
import { Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Typography, themedStyles } from '@/theme';
import { useLayoutDirection } from '@/i18n';
import { Text } from './Text';

/**
 * The iOS back button: a chevron and the previous screen's name in system blue.
 * The chevron points to the start edge (left in English, right in Hebrew).
 */
export function BackLink({
  label,
  onPress,
  accessibilityLabel,
  testID,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const rtl = useLayoutDirection() === 'rtl';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      hitSlop={8}
    >
      <Ionicons name={rtl ? 'chevron-forward' : 'chevron-back'} size={24} color={Colors.accent} style={styles.chevron} />
      <Text variant="bodyLarge" style={styles.text} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = themedStyles((Colors) => ({
  back: {
    minHeight: Typography.minTap,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 1,
  },
  chevron: {
    marginStart: -6,
  },
  text: {
    color: Colors.accent,
  },
  pressed: {
    opacity: 0.5,
  },
}));
