import React from 'react';
import { Pressable, Text, StyleSheet, ViewStyle, TextStyle, ActivityIndicator } from 'react-native';
import { Colors, Typography } from '../../theme';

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
 * A standard button component that follows the "Decorated Book" design system.
 * Ensures a minimum tap target of 44pt.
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
  const isActionDisabled = disabled || isLoading;

  const getVariantStyle = () => {
    switch (variant) {
      case 'secondary':
        return styles.secondaryButton;
      case 'outline':
        return styles.outlineButton;
      case 'ghost':
        return styles.ghostButton;
      case 'primary':
      default:
        return styles.primaryButton;
    }
  };

  const getVariantTextStyle = () => {
    switch (variant) {
      case 'secondary':
        return styles.secondaryText;
      case 'outline':
        return styles.outlineText;
      case 'ghost':
        return styles.ghostText;
      case 'primary':
      default:
        return styles.primaryText;
    }
  };

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={isActionDisabled}
      style={({ pressed }) => [
        styles.button,
        getVariantStyle(),
        isActionDisabled && styles.disabledButton,
        pressed && !isActionDisabled && styles.pressed,
        style,
      ]}
      accessibilityLabel={accessibilityLabel || label}
      accessibilityRole="button"
    >
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'ghost' ? Colors.accent : Colors.paper}
        />
      ) : (
        <Text style={[styles.baseText, getVariantTextStyle(), textStyle]}>{label}</Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    minHeight: Typography.minTap,
  },
  primaryButton: {
    backgroundColor: Colors.accent,
  },
  secondaryButton: {
    backgroundColor: Colors.buttonSecondary,
  },
  outlineButton: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.accent,
  },
  ghostButton: {
    backgroundColor: 'transparent',
  },
  disabledButton: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  baseText: {
    fontFamily: Typography.bodySemi,
    fontSize: 16,
    fontWeight: '600',
  },
  primaryText: {
    color: Colors.paper,
  },
  secondaryText: {
    color: Colors.ink,
  },
  outlineText: {
    color: Colors.accent,
  },
  ghostText: {
    color: Colors.muted,
  },
});
