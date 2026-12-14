import React from 'react';
import { Pressable, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Colors, Typography, themedStyles } from '@/theme';
import { useInputDirection } from '@/i18n';
import { useTextScale } from '@/theme/scale';

export interface SearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A rounded search box with a magnifier and a clear button. */
export function SearchField({ value, onChangeText, placeholder, style, testID }: SearchFieldProps) {
  const { t } = useTranslation();
  const inputDirection = useInputDirection(value);
  const textScale = useTextScale();
  return (
    <View style={[styles.box, style]}>
      <Ionicons name="search" size={18} color={Colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.muted}
        returnKeyType="search"
        autoCorrect={false}
        style={[styles.input, inputDirection, textScale !== 1 && { fontSize: Math.round(16 * textScale) }]}
        accessibilityLabel={placeholder}
        testID={testID}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.clearSearch')}
          testID={testID ? `${testID}-clear` : undefined}
        >
          <Ionicons name="close-circle" size={18} color={Colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 40,
    paddingHorizontal: Typography.spacing.sm + 2,
    borderRadius: Typography.radius.sm + 2,
    borderCurve: 'continuous',
    // The iOS search bar: a grey fill, no outline.
    backgroundColor: Colors.fill,
  },
  input: {
    flex: 1,
    minHeight: 40,
    fontFamily: Typography.body,
    fontSize: 17,
    color: Colors.ink,
    textAlign: 'auto',
    outlineStyle: 'none',
  } as object,
}));
