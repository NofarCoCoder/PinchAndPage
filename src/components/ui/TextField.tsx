import React from 'react';
import { View, TextInput, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { Colors, Typography } from '../../theme';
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
}) => {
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
        accessibilityLabel={accessibilityLabel ?? label}
        style={[
          styles.input,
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

const styles = StyleSheet.create({
  container: {
    marginBottom: Typography.spacing.sm,
  },
  label: {
    marginBottom: 4,
    color: Colors.ink,
    fontWeight: '500',
  },
  input: {
    height: 48,
    paddingHorizontal: 12,
    fontFamily: Typography.body,
    fontSize: 16,
    color: Colors.ink,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingVertical: 8,
    backgroundColor: Colors.paper,
  },
  inputError: {
    borderColor: Colors.error,
  },
  errorText: {
    color: Colors.error,
    marginTop: 4,
  },
});
