import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '@/theme';
import { LANGUAGES, setAppLanguage, type AppLanguage } from '@/i18n';

import { styles } from './LanguageDropdown.styles';
/**
 * A drop-down list of the app's languages. Tapping the field opens the list right
 * under it; picking a language switches the app at once. `compact` is the small
 * pill for the sign-in screens: a globe, the language and a chevron, with the
 * list floating under it.
 */
export function LanguageDropdown({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const active = LANGUAGES.find((language) => language.code === i18n.language) ?? LANGUAGES[0];

  const choose = async (code: AppLanguage) => {
    setOpen(false);
    if (code !== active.code) await setAppLanguage(code);
  };

  return (
    <View>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={`${t('settings.chooseLanguage')}: ${active.nativeName}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          compact ? styles.pill : styles.field,
          open && styles.fieldOpen,
          pressed && styles.pressed,
        ]}
        testID="language-dropdown"
        hitSlop={compact ? 6 : undefined}
      >
        {compact ? <Ionicons name="globe-outline" size={15} color={Colors.ink} /> : null}
        <Text variant={compact ? 'bodySmall' : 'bodyMedium'} style={styles.fieldText}>
          {active.nativeName}
        </Text>
        <View style={[styles.chevron, compact && styles.chevronSmall, open && styles.chevronOpen]} />
      </Pressable>

      {open ? (
        <View style={[styles.list, compact && styles.listFloating]} accessibilityRole="menu" testID="language-options">
          {LANGUAGES.map((language, index) => {
            const selected = language.code === active.code;
            return (
              <Pressable
                key={language.code}
                onPress={() => choose(language.code)}
                accessibilityRole="menuitem"
                accessibilityState={{ selected }} aria-checked={selected}
                style={({ pressed }) => [
                  styles.option,
                  index > 0 && styles.optionDivider,
                  pressed && styles.pressed,
                ]}
                testID={`language-option-${language.code}`}
              >
                <Text variant="bodyMedium" style={[styles.optionText, selected && styles.optionTextSelected]}>
                  {language.nativeName}
                </Text>
                {selected ? (
                  <Text variant="bodyMedium" style={styles.check}>
                    ✓
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
