import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { BackLink } from '@/components/ui/BackLink';
import { BookPicker } from '@/features/import/components/BookPicker';
import { SharedPreview, shareService } from '@/features/share';
import { Colors, Typography, themedStyles, wash } from '@/theme';

/**
 * A link someone shared: a preview of their cookbook or recipe, and one button
 * that adds a copy to this person's own account (a recipe goes into a cookbook
 * they pick). The original stays theirs; nothing on it can be changed from here.
 */
export default function SharedScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [bookId, setBookId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shared = useQuery({
    queryKey: ['shared', token],
    queryFn: () => shareService.view(token!),
    enabled: !!token,
    retry: false,
    gcTime: 0,
  });

  const add = async () => {
    if (!token || !shared.data) return;
    if (shared.data.kind === 'recipe' && !bookId) {
      setError(t('share.pickBook'));
      return;
    }
    setAdding(true);
    setError(null);
    try {
      const result = await shareService.copy(token, bookId ?? undefined);
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      await queryClient.invalidateQueries({ queryKey: ['recipes'] });
      router.replace((result.recipeId ? `/recipes/${result.recipeId}` : `/books/${result.bookId}`) as never);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('share.failedText'));
      setAdding(false);
    }
  };

  const goHome = () => (router.canGoBack() ? router.back() : router.replace('/' as never));

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BackLink label={t('share.back')} onPress={goHome} />
        <Text variant="h1" style={styles.title}>
          {shared.data?.kind === 'recipe' ? t('share.titleRecipe') : t('share.titleBook')}
        </Text>

        {shared.isLoading ? (
          <ActivityIndicator color={Colors.accent} style={styles.loader} />
        ) : shared.error || !shared.data ? (
          <View style={styles.notice} testID="shared-error">
            <Text variant="bodyMedium" style={styles.noticeText}>
              {shared.error instanceof Error ? shared.error.message : t('share.notFound')}
            </Text>
          </View>
        ) : (
          <>
            <SharedPreview shared={shared.data} />
            {shared.data.kind === 'recipe' ? (
              <BookPicker selectedBookId={bookId} onSelect={setBookId} />
            ) : null}
            {error ? (
              <Text variant="bodySmall" style={styles.error} testID="shared-add-error">
                {error}
              </Text>
            ) : null}
            <Button
              label={shared.data.kind === 'recipe' ? t('share.addRecipe') : t('share.addBook')}
              onPress={add}
              isLoading={adding}
              testID="shared-add"
            />
            <Text variant="caption" style={styles.hint}>
              {t('share.copyHint')}
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: Typography.spacing.lg,
    gap: Typography.spacing.md,
  },
  title: {
    color: Colors.ink,
  },
  loader: {
    marginTop: Typography.spacing.xl,
  },
  notice: {
    padding: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.notice,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
  },
  noticeText: {
    color: Colors.noticeInk,
  },
  error: {
    color: Colors.error,
  },
  hint: {
    color: Colors.muted,
    textAlign: 'center',
  },
}));
