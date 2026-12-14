import React from 'react';
import { View, ViewStyle } from 'react-native';
import { Text } from './Text';
import { Typography, themedStyles, glass } from '../../theme';

/**
 * A card component for grouping related content.
 * Uses a subtle border and paper-like background.
 */
export interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  description?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  description,
}) => {
  return (
    <View style={[styles.container, style]}>
      {description && (
        <View style={styles.descriptionContainer}>
          <Text variant="bodySmall">{description}</Text>
        </View>
      )}
      {children}
    </View>
  );
};

// An inset-grouped cell: white on the grouped background, no outline.
const styles = themedStyles((Colors, Shadows) => ({
  container: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    padding: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    borderCurve: 'continuous',
    boxShadow: Shadows.soft,
    // Ensure a proper min-height for card content
    minHeight: 100,
  },
  descriptionContainer: {
    marginBottom: Typography.spacing.md,
  },
}));
