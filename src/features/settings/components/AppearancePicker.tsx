import React from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Colors, themedStyles } from '@/theme';
import { setAppearancePreference, useAppearancePreference, type AppearancePreference } from '@/theme/appearance';
import { tapFeedback } from '@/lib/haptics';
import { reopenMenuAfterRedraw } from './menuReopen';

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

const styles = themedStyles((Colors) => ({
  row: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 52,
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  optionSelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    color: Colors.ink,
    fontWeight: '600',
  },
  textSelected: {
    color: Colors.ink,
  },
}));
