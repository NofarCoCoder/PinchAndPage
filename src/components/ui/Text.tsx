import React from 'react';
import { Text as RNText, TextProps, TextStyle } from 'react-native';
import { Typography, themedStyles } from '../../theme';
import { useLayoutDirection } from '../../i18n';
import { scaleTextStyle, useTextScale } from '../../theme/scale';

/**
 * A standard Text component used throughout the app.
 * Defaults to the "Ink" color and the "Body" typography.
 */
export interface StyledTextProps extends TextProps {
  variant?: 'h1' | 'h2' | 'h3' | 'bodyLarge' | 'bodyMedium' | 'bodySmall' | 'caption';
  /**
   * For text people wrote (recipe names, ingredients, steps): follow the text's
   * own direction, so an English recipe reads correctly in the Hebrew app and
   * the other way round.
   */
  autoDirection?: boolean;
}

/** 'rtl' when the first letter is Hebrew or Arabic, 'ltr' when it's another script. */
export function textDirection(text: string): 'rtl' | 'ltr' | undefined {
  const match = /[A-Za-z\u00C0-\u024F\u0590-\u05FF\u0600-\u06FF]/.exec(text);
  if (!match) return undefined;
  return /[\u0590-\u05FF\u0600-\u06FF]/.test(match[0]) ? 'rtl' : 'ltr';
}

export const Text: React.FC<StyledTextProps> = ({
  children,
  variant = 'bodyMedium',
  style,
  autoDirection,
  ...props
}) => {
  // iOS aligns "natural" text by writing direction, so pass the language's direction.
  const appDirection = useLayoutDirection();
  const own = autoDirection && typeof children === 'string' ? textDirection(children) : undefined;
  const writingDirection = own ?? appDirection;
  const scale = useTextScale();
  const variantStyles: Record<string, TextStyle> = {
    // iOS text styles in the system font: bold large titles, semibold headlines.
    h1: { fontFamily: Typography.heading, fontSize: Typography.sizes.h1, lineHeight: 41, fontWeight: Typography.headingWeight, letterSpacing: Typography.heading === 'System' ? 0.37 : 0 },
    h2: { fontFamily: Typography.heading, fontSize: Typography.sizes.h2, lineHeight: 28, fontWeight: Typography.headingWeight, letterSpacing: Typography.heading === 'System' ? 0.35 : 0 },
    h3: { fontFamily: Typography.headingSemi, fontSize: Typography.sizes.h3, lineHeight: 22, fontWeight: '600', letterSpacing: Typography.body === 'System' ? -0.41 : 0 },
    bodyLarge: { fontFamily: Typography.body, fontSize: Typography.sizes.bodyLarge, lineHeight: 24, letterSpacing: Typography.body === 'System' ? -0.41 : 0 },
    bodyMedium: { fontFamily: Typography.body, fontSize: Typography.sizes.bodyMedium, lineHeight: 22, letterSpacing: Typography.body === 'System' ? -0.32 : 0 },
    bodySmall: { fontFamily: Typography.body, fontSize: Typography.sizes.bodySmall, lineHeight: 20, letterSpacing: Typography.body === 'System' ? -0.24 : 0 },
    caption: { fontFamily: Typography.bodyMedium, fontSize: Typography.sizes.caption, lineHeight: 18, letterSpacing: Typography.body === 'System' ? -0.08 : 0 },
  };

  return (
    <RNText
      // On tablets every size is 20% larger, including sizes set by the caller.
      style={scaleTextStyle([styles.default, { writingDirection }, variantStyles[variant], style], scale)}
      {...props}
    >
      {children}
    </RNText>
  );
};

export const StyledText = Text;

const styles = themedStyles((Colors) => ({
  default: {
    color: Colors.ink,
  },
}));
