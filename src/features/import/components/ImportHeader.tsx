import { BackLink } from '@/components/ui/BackLink';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Typography, themedStyles } from '@/theme';
import { useTranslation } from 'react-i18next';

export interface ImportHeaderProps {
  kicker: string;
  title: string;
  subtitle?: string;
  backLabel?: string;
}

/** Back link plus heading shared by the import screens. */
export function ImportHeader({ kicker, title, subtitle, backLabel }: ImportHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={styles.wrapper}>
      <BackLink onPress={goBack} label={backLabel ?? t('import.back')} accessibilityLabel={t('import.backLabel')} testID="import-back" />
      <Text variant="h2" style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodyMedium" style={styles.subtitle}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  wrapper: {
    marginBottom: Typography.spacing.lg,
  },
  back: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginBottom: Typography.spacing.sm,
  },
  backText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.muted,
    marginTop: Typography.spacing.xs,
  },
}));
