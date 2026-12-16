import { Pressable, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Colors } from '@/theme';
import { useInputDirection } from '@/i18n';
import { useTextScale } from '@/theme/scale';

import { styles } from './SearchField.styles';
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
