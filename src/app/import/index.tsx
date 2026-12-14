import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Typography, themedStyles, wash, glass } from '@/theme';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { MAX_BULK_PHOTOS, importDraftStore } from '@/features/import';
import { OfflineBanner } from '@/features/cooking';
import { useTranslation } from 'react-i18next';
import { useLayoutDirection } from '@/i18n';

interface Choice {
  key: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  description: string;
  href: Href;
  onBefore?: () => void;
}

/** "Add a recipe" chooser: from a link, pasted text, photos, or typed in by hand. */
export default function ImportChooserScreen() {
  const router = useRouter();
  const { bookId } = useLocalSearchParams<{ bookId?: string }>();
  const params = bookId ? { bookId } : {};
  const { t } = useTranslation();
  const direction = useLayoutDirection();

  const choices: Choice[] = [
    {
      key: 'link',
      icon: 'link-outline',
      title: t('import.choice.linkTitle'),
      description: t('import.choice.linkText'),
      href: { pathname: '/import/link', params },
    },
    {
      key: 'text',
      icon: 'document-text-outline',
      title: t('import.choice.textTitle'),
      description: t('import.choice.textText'),
      href: { pathname: '/import/text', params },
    },
    {
      key: 'photo',
      icon: 'camera-outline',
      title: t('import.choice.photoTitle'),
      description: t('import.choice.photoText'),
      href: { pathname: '/import/photo', params },
    },
    {
      key: 'many',
      icon: 'images-outline',
      title: t('import.choice.manyTitle'),
      description: t('import.choice.manyText', { count: MAX_BULK_PHOTOS }),
      href: { pathname: '/import/many', params },
    },
    {
      key: 'video',
      icon: 'videocam-outline',
      title: t('import.choice.videoTitle'),
      description: t('import.choice.videoText'),
      href: { pathname: '/import/video', params },
    },
    {
      key: 'manual',
      icon: 'create-outline',
      title: t('import.choice.manualTitle'),
      description: t('import.choice.manualText'),
      href: { pathname: '/import/review', params },
      onBefore: () =>
        importDraftStore.set({
          draft: { title: '', ingredients: [], instructions: '' },
          method: 'manual',
          bookId,
        }),
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message={t('import.choice.offline')} />
        <ImportHeader
          kicker={t('import.choice.kicker')}
          title={t('import.choice.title')}
          subtitle={t('import.choice.subtitle')}
        />
        {choices.map((choice) => (
          <PressableScale
            key={choice.key}
            onPress={() => {
              choice.onBefore?.();
              router.push(choice.href);
            }}
            style={styles.choice}
            accessibilityRole="button"
            accessibilityLabel={`${choice.title}. ${choice.description}`}
            testID={`import-choice-${choice.key}`}
          >
            <View style={styles.iconRing}>
              <Ionicons name={choice.icon} size={22} color={Colors.onAccent} />
            </View>
            <View style={styles.choiceText}>
              <Text variant="h3" style={styles.choiceTitle}>
                {choice.title}
              </Text>
              <Text variant="bodySmall" style={styles.choiceDescription}>
                {choice.description}
              </Text>
            </View>
            <Ionicons name={direction === 'rtl' ? 'chevron-back' : 'chevron-forward'} size={18} color={Colors.muted} />
          </PressableScale>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors, Shadows) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
  container: {
    padding: Typography.spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    borderCurve: 'continuous',
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    boxShadow: Shadows.soft,
  },
  // Settings-style icon tiles: a white glyph on a rounded blue square.
  iconRing: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceText: { flex: 1 },
  choiceTitle: { color: Colors.ink, marginBottom: 2 },
  choiceDescription: { color: Colors.muted },
}));
