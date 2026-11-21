import React from 'react';
import { View, ViewStyle, StyleSheet } from 'react-native';
import { Text } from './Text';
import { Colors, Typography } from '../../theme';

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

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Typography.spacing.md,
    borderRadius: 12,
    // Ensure a proper min-height for card content
    minHeight: 100,
  },
  descriptionContainer: {
    marginBottom: Typography.spacing.md,
  },
});
