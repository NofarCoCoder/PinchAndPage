import React from 'react';
import { View, ViewStyle } from 'react-native';
import { Text } from './Text';
import { styles } from './Card.styles';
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
