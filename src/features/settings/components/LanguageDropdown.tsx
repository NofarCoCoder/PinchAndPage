import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Typography, themedStyles, glass } from '@/theme';
import { LANGUAGES, setAppLanguage, type AppLanguage } from '@/i18n';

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

const styles = themedStyles((Colors) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 12,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    boxShadow: '0px 4px 14px rgba(16, 18, 27, 0.12)',
  },
  fieldOpen: {
    borderColor: Colors.ink,
  },
  chevronSmall: {
    width: 6,
    height: 6,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    marginTop: -3,
    marginHorizontal: 1,
  },
  // Floats under the pill, on the screen's right edge, over whatever is below.
  listFloating: {
    position: 'absolute',
    top: 40,
    right: 0,
    minWidth: 150,
    zIndex: 10,
    boxShadow: '0px 10px 30px rgba(16, 18, 27, 0.18)',
  },
  fieldText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  // A drawn chevron: two borders of a small square, rotated to point down (or up when open).
  chevron: {
    width: 9,
    height: 9,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: Colors.ink,
    transform: [{ rotate: '45deg' }],
    marginTop: -4,
    marginHorizontal: 4,
  },
  chevronOpen: {
    transform: [{ rotate: '-135deg' }],
    marginTop: 4,
  },
  list: {
    marginTop: Typography.spacing.xs,
    borderRadius: 12,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: Typography.spacing.md,
  },
  optionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  optionText: {
    color: Colors.ink,
  },
  optionTextSelected: {
    fontWeight: '600',
  },
  check: {
    color: Colors.accent,
    fontWeight: '700',
  },
  pressed: {
    backgroundColor: Colors.buttonSecondary,
  },
}));
