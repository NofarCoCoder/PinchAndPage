import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Chip } from '@/components/ui/Chip';
import { LANGUAGES, currentLanguage, setAppLanguage, type AppLanguage } from '@/i18n';

import { styles } from './LanguagePicker.styles';
export interface LanguagePickerProps {
  /** Small chips aligned to the end, for the sign-in screens. Default: a full-width two-part switch. */
  compact?: boolean;
}

/** Lets the person switch the app between English and Hebrew. */
export function LanguagePicker({ compact = false }: LanguagePickerProps) {
  const { t, i18n } = useTranslation();
  const [switching, setSwitching] = useState(false);
  const active = (i18n.language as AppLanguage) ?? currentLanguage();

  const choose = async (code: AppLanguage) => {
    if (code === active || switching) return;
    setSwitching(true);
    try {
      await setAppLanguage(code);
    } finally {
      setSwitching(false);
    }
  };

  if (compact) {
    return (
      <View
        style={[styles.row, styles.compact]}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('settings.language')}
        testID="language-picker"
      >
        {LANGUAGES.map((language) => (
          <Chip
            key={language.code}
            label={language.nativeName}
            selected={language.code === active}
            onPress={() => choose(language.code)}
            testID={`language-${language.code}`}
          />
        ))}
      </View>
    );
  }

  return (
    <View
      style={styles.segmented}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('settings.language')}
      testID="language-picker"
    >
      {LANGUAGES.map((language) => {
        const selected = language.code === active;
        return (
          <Pressable
            key={language.code}
            onPress={() => choose(language.code)}
            disabled={switching}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: switching }}
            accessibilityLabel={language.nativeName}
            style={({ pressed }) => [
              styles.segment,
              selected && styles.segmentSelected,
              pressed && !selected && styles.segmentPressed,
            ]}
            testID={`language-${language.code}`}
          >
            <Text variant="bodyMedium" style={[styles.segmentText, selected && styles.segmentTextSelected]}>
              {language.nativeName}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
