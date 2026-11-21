import React from 'react';
import { Text as RNText, TextProps, TextStyle, StyleSheet } from 'react-native';
import { Colors, Typography } from '../../theme';

/**
 * A standard Text component used throughout the app.
 * Defaults to the "Ink" color and the "Body" typography.
 */
export interface StyledTextProps extends TextProps {
  variant?: 'h1' | 'h2' | 'h3' | 'bodyLarge' | 'bodyMedium' | 'bodySmall' | 'caption';
}

export const Text: React.FC<StyledTextProps> = ({
  children,
  variant = 'bodyMedium',
  style,
  ...props
}) => {
  const variantStyles: Record<string, TextStyle> = {
    h1: { fontFamily: Typography.heading, fontSize: Typography.sizes.h1, fontWeight: '700' },
    h2: { fontFamily: Typography.heading, fontSize: Typography.sizes.h2, fontWeight: '700' },
    h3: { fontFamily: Typography.headingSemi, fontSize: Typography.sizes.h3, fontWeight: '600' },
    bodyLarge: { fontFamily: Typography.body, fontSize: Typography.sizes.bodyLarge },
    bodyMedium: { fontFamily: Typography.body, fontSize: Typography.sizes.bodyMedium },
    bodySmall: { fontFamily: Typography.body, fontSize: Typography.sizes.bodySmall },
    caption: { fontFamily: Typography.bodyMedium, fontSize: Typography.sizes.caption, fontWeight: '500' },
  };

  return (
    <RNText
      style={[
        styles.default,
        variantStyles[variant],
        style,
      ]}
      {...props}
    >
      {children}
    </RNText>
  );
};

export const StyledText = Text;

const styles = StyleSheet.create({
  default: {
    color: Colors.ink,
  },
});
