import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Colors, Typography } from '@/theme';

export interface ImportHeaderProps {
  kicker: string;
  title: string;
  subtitle?: string;
  backLabel?: string;
}

/** Back link plus heading shared by the import screens. */
export function ImportHeader({ kicker, title, subtitle, backLabel = '← Back' }: ImportHeaderProps) {
  const router = useRouter();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={goBack}
        style={styles.back}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        testID="import-back"
      >
        <Text variant="bodyMedium" style={styles.backText}>
          {backLabel}
        </Text>
      </Pressable>
      <Text variant="caption" style={styles.kicker}>
        {kicker}
      </Text>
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

const styles = StyleSheet.create({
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
  kicker: {
    color: Colors.accent,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.muted,
    marginTop: Typography.spacing.xs,
  },
});
