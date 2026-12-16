import React from 'react';
import { scaleTextStyle, useTextScale } from '@/theme/scale';
import { ActivityIndicator, Pressable, Text, type TextStyle, type ViewStyle } from 'react-native';
import { Colors } from '../../theme';
import { tapFeedback } from '../../lib/haptics';

import { styles } from './Button.styles';
export interface ButtonProps {
  label: string;
  onPress: () => void;
  style?: ViewStyle;
  textStyle?: TextStyle;
  disabled?: boolean;
  isLoading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Quiet, solid buttons: sapphire for the main action, pale blue-grey for a
 * secondary one, a hairline outline or plain text for the rest. Minimum 48pt tall.
 */
export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  style,
  textStyle,
  disabled = false,
  isLoading = false,
  variant = 'primary',
  accessibilityLabel,
  testID,
}) => {
  const textScale = useTextScale();
  const isActionDisabled = disabled || isLoading;

  return (
    <Pressable
      testID={testID}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      disabled={isActionDisabled}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        pressed && !isActionDisabled && (variant === 'primary' ? styles.primaryPressed : styles.pressed),
        isActionDisabled && styles.disabled,
        style,
      ]}
      accessibilityLabel={accessibilityLabel || label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isActionDisabled, busy: isLoading }}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={variant === 'primary' ? Colors.onAccent : Colors.accent} />
      ) : (
        <Text style={scaleTextStyle([styles.text, styles[`${variant}Text`], textStyle], textScale)} numberOfLines={2}>
          {label}
        </Text>
      )}
    </Pressable>
  );
};
