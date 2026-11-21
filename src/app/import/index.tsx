import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Colors, Typography } from '@/theme';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { importDraftStore } from '@/features/import';
import { OfflineBanner } from '@/features/cooking';

interface Choice {
  key: string;
  glyph: string;
  title: string;
  description: string;
  href: Href;
  onBefore?: () => void;
}

/** "Add a recipe" chooser: from a link, from photos, or typed in by hand. */
export default function ImportChooserScreen() {
  const router = useRouter();
  const { bookId } = useLocalSearchParams<{ bookId?: string }>();
  const params = bookId ? { bookId } : {};

  const choices: Choice[] = [
    {
      key: 'link',
      glyph: '🔗',
      title: 'From a link',
      description: 'Paste a recipe website or TikTok link. We pull out the ingredients and steps.',
      href: { pathname: '/import/link', params },
    },
    {
      key: 'photo',
      glyph: '📷',
      title: 'From photos',
      description: 'Snap a cookbook page or a handwritten card (up to 5 pages).',
      href: { pathname: '/import/photo', params },
    },
    {
      key: 'manual',
      glyph: '✍️',
      title: 'Type it in',
      description: 'Write the recipe yourself.',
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
        <OfflineBanner message="Offline — importing needs a connection. You can still type a recipe once you’re back online." />
        <ImportHeader
          kicker="NEW PAGE"
          title="Add a Recipe"
          subtitle="Choose how you’d like to bring it in. You’ll check everything before it’s saved."
        />
        {choices.map((choice) => (
          <Pressable
            key={choice.key}
            onPress={() => {
              choice.onBefore?.();
              router.push(choice.href);
            }}
            style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
            accessibilityRole="button"
            accessibilityLabel={`${choice.title}. ${choice.description}`}
            testID={`import-choice-${choice.key}`}
          >
            <Text style={styles.glyph}>{choice.glyph}</Text>
            <View style={styles.choiceText}>
              <Text variant="h3" style={styles.choiceTitle}>
                {choice.title}
              </Text>
              <Text variant="bodySmall" style={styles.choiceDescription}>
                {choice.description}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.paper },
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
    padding: Typography.spacing.lg,
    marginBottom: Typography.spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
  },
  choicePressed: { opacity: 0.85 },
  glyph: { fontSize: 28 },
  choiceText: { flex: 1 },
  choiceTitle: { color: Colors.ink, marginBottom: 2 },
  choiceDescription: { color: Colors.muted },
  chevron: { fontSize: 28, color: Colors.accent },
});
