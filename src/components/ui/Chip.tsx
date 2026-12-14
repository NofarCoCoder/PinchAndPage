import React from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { Typography, themedStyles } from '@/theme';
import { tapFeedback } from '@/lib/haptics';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 'toggle' (default) is a selectable option; 'tag' is a read-only label. */
  variant?: 'toggle' | 'tag';
  /** Shows a trailing × and announces the chip as removable. */
  removable?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** Rounded pill used for tags, filters, cookbook choice and language choice. */
export function Chip({
  label,
  selected = false,
  onPress,
  variant = 'toggle',
  removable = false,
  accessibilityLabel,
  testID,
  style,
}: ChipProps) {
  const isTag = variant === 'tag';
  const content = (
    <Text
      variant="bodySmall"
      style={[styles.text, isTag && styles.tagText, selected && styles.textSelected]}
      numberOfLines={1}
    >
      {removable ? `${label}  ×` : label}
    </Text>
  );

  if (!onPress) {
    return (
      <Pressable disabled style={[styles.chip, isTag && styles.tag, style]} testID={testID} accessibilityRole="text">
        {content}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        isTag && styles.tag,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
      accessibilityRole={removable ? 'button' : 'checkbox'}
      accessibilityState={removable ? undefined : { checked: selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}

const styles = themedStyles((Colors) => ({
  chip: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.pill,
    backgroundColor: Colors.surface,
  },
  tag: {
    minHeight: 28,
    paddingHorizontal: Typography.spacing.sm + 2,
    borderWidth: 0,
    backgroundColor: Colors.accentSoft,
  },
  selected: {
    backgroundColor: Colors.accent,
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    color: Colors.ink,
    fontWeight: '500',
  },
  tagText: {
    fontSize: 13,
    color: Colors.accent,
  },
  textSelected: {
    color: Colors.onAccent,
    fontWeight: '600',
  },
}));
