import React from 'react';
import { scaleTextStyle, useTextScale } from '@/theme/scale';
import { ActivityIndicator, Pressable, StyleSheet, Text, type TextStyle, type ViewStyle } from 'react-native';
import { Colors, Typography, themedStyles, glass, sheen } from '../../theme';
import { tapFeedback } from '../../lib/haptics';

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

// iOS buttons: a filled system-blue button for the main action, a tinted one
// for the second, a grey bordered one for alternatives, and plain blue text.
const styles = themedStyles((Colors) => ({
  button: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Typography.radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    minHeight: 50,
  },
  primary: {
    backgroundColor: Colors.accent,
    ...sheen(Colors),
  },
  secondary: {
    backgroundColor: Colors.buttonSecondary,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  // The iOS grey button: a neutral fill that reads on white sheets and grey pages.
  outline: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    boxShadow: '0px 1px 1px rgba(16, 18, 27, 0.04), 0px 6px 16px rgba(16, 18, 27, 0.06)',
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  primaryPressed: {
    backgroundColor: Colors.buttonPrimary,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    fontFamily: Typography.body,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.41,
    textAlign: 'center',
  },
  primaryText: {
    color: Colors.onAccent,
  },
  secondaryText: {
    color: Colors.accent,
  },
  outlineText: {
    color: Colors.accent,
  },
  ghostText: {
    color: Colors.accent,
  },
}));
