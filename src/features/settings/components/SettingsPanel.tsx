import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Typography, themedStyles } from '@/theme';
import { LanguageDropdown } from './LanguageDropdown';
import { AppearancePicker } from './AppearancePicker';
import { ColorWheel, FontPicker, TextSizePicker, ThemePicker } from './LookPickers';

/**
 * The side menu's View page: everything about how the app looks and reads.
 * Language, light or dark, colors (ready-made themes or any color on the
 * wheel), the font and the text size.
 */
export function SettingsPanel() {
  const { t } = useTranslation();
  return (
    <View testID="settings-panel">
      <Section title={t('settings.language')} hint={t('settings.languageHint')} labelId="language-label">
        <LanguageDropdown />
      </Section>

      <Section title={t('settings.appearance')} hint={t('settings.appearanceHint')}>
        <AppearancePicker />
      </Section>

      <Section title={t('settings.theme')}>
        <ThemePicker />
      </Section>

      <Section title={t('settings.colorWheel')}>
        <ColorWheel />
      </Section>

      <Section title={t('settings.font')} hint={t('settings.fontHint')}>
        <FontPicker />
      </Section>

      <Section title={t('settings.textSize')} hint={t('settings.textSizeHint')}>
        <TextSizePicker />
      </Section>
    </View>
  );
}

function Section({ title, hint, labelId, children }: { title: string; hint?: string; labelId?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="bodyMedium" style={styles.label} nativeID={labelId} accessibilityRole="header">
        {title}
      </Text>
      {children}
      {hint ? (
        <Text variant="caption" style={styles.hint}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  section: {
    marginBottom: Typography.spacing.xl,
  },
  label: {
    color: Colors.ink,
    fontWeight: '600',
    marginBottom: Typography.spacing.sm,
    marginStart: Typography.spacing.xs,
  },
  hint: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
    marginStart: Typography.spacing.xs,
  },
}));
