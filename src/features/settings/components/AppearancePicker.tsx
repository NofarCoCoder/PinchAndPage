import React from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Colors } from '@/theme';
import { setAppearancePreference, useAppearancePreference, type AppearancePreference } from '@/theme/appearance';
import { tapFeedback } from '@/lib/haptics';
import { reopenMenuAfterRedraw } from './menuReopen';

import { styles } from './AppearancePicker.styles';
const OPTIONS: { value: AppearancePreference; icon: React.ComponentProps<typeof Ionicons>['name']; label: string }[] = [
  { value: 'system', icon: 'phone-portrait-outline', label: 'settings.appearanceSystem' },
  { value: 'light', icon: 'sunny-outline', label: 'settings.appearanceLight' },
  { value: 'dark', icon: 'moon-outline', label: 'settings.appearanceDark' },
];

/** System / Light / Dark. The app redraws in the new colors straight away. */
export function AppearancePicker() {
  const { t } = useTranslation();
  const current = useAppearancePreference();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('settings.appearance')}>
      {OPTIONS.map((option) => {
        const selected = option.value === current;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              tapFeedback();
              if (option.value !== current) reopenMenuAfterRedraw('settings');
              setAppearancePreference(option.value);
            }}
            style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.pressed]}
            accessibilityRole="radio"
            accessibilityState={{ selected }} aria-checked={selected}
            testID={`appearance-${option.value}`}
          >
            <Ionicons name={option.icon} size={20} color={Colors.ink} />
            <Text variant="bodySmall" style={[styles.text, selected && styles.textSelected]}>
              {t(option.label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
