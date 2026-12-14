import React from 'react';
import { View, TextInput, ViewStyle, TextStyle } from 'react-native';
import { useInputDirection } from '../../i18n';
import { useTextScale } from '../../theme/scale';
import { Colors, Typography, themedStyles } from '../../theme';
import { StyledText } from './Text';

export interface TextFieldProps {
  label?: string;
  placeholder?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  multiline?: boolean;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'phone-pad' | 'url';
  autoCorrect?: boolean;
  onSubmitEditing?: () => void;
  accessibilityLabel?: string;
  style?: ViewStyle;
  inputStyle?: TextStyle;
  error?: string;
  testID?: string;
  maxLength?: number;
  /** The keyboard's return key. */
  returnKeyType?: 'done' | 'search' | 'next' | 'go';
}

/**
 * A standard text input for labels and descriptions following the "Decorated Book" aesthetic.
 */
export const TextField: React.FC<TextFieldProps> = ({
  label,
  placeholder,
  value,
  onChangeText,
  multiline,
  secureTextEntry,
  autoCapitalize,
  keyboardType,
  autoCorrect,
  onSubmitEditing,
  accessibilityLabel,
  style,
  inputStyle,
  error,
  testID,
  maxLength,
  returnKeyType,
}) => {
  const inputDirection = useInputDirection(value);
  const textScale = useTextScale();
  return (
    <View style={[styles.container, style]}>
      {label && <StyledText variant="bodySmall" style={styles.label}>{label}</StyledText>}
      <TextInput
        testID={testID}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        autoCorrect={autoCorrect}
        onSubmitEditing={onSubmitEditing}
        maxLength={maxLength}
        returnKeyType={returnKeyType}
        accessibilityLabel={accessibilityLabel ?? label}
        style={[
          styles.input,
          inputDirection,
          textScale !== 1 && { fontSize: Math.round(17 * textScale) },
          error ? styles.inputError : undefined,
          inputStyle,
        ]}
        placeholderTextColor={Colors.muted}
      />
      {error ? (
        <StyledText variant="caption" style={styles.errorText}>
          {error}
        </StyledText>
      ) : null}
    </View>
  );
};

// iOS text fields: a soft grey fill (tertiarySystemFill), no outline, rounded
// corners; it reads on both the grouped background and white cells.
const styles = themedStyles((Colors) => ({
  container: {
    marginBottom: Typography.spacing.sm,
  },
  label: {
    marginBottom: 6,
    color: Colors.muted,
    fontWeight: '500',
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    fontFamily: Typography.body,
    fontSize: 17,
    color: Colors.ink,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: Typography.radius.sm + 2,
    borderCurve: 'continuous',
    paddingVertical: 10,
    backgroundColor: Colors.fill,
  },
  inputError: {
    borderColor: Colors.error,
  },
  errorText: {
    color: Colors.error,
    marginTop: 4,
  },
}));
