import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Text } from '@/components/ui/Text';
import { Typography, themedStyles, wash } from '@/theme';
import { confirmAction } from '@/lib/dialogs';
import { BookPicker } from '@/features/import/components/BookPicker';
import { confidenceHints, importDraftStore, type PendingImport } from '@/features/import';
import {
  RecipeEditor,
  recipeQueryKey,
  recipeService,
  recipesQueryKey,
  type RecipeFormValues,
} from '@/features/recipes';
import { useBooks } from '@/features/books';
import type { Recipe } from '@/shared/types';
import { useTranslation } from 'react-i18next';

const METHOD_NOTES: Record<PendingImport['method'], string | null> = {
  structured: 'import.review.structured',
  caption: 'import.review.caption',
  ai: 'import.review.ai',
  text: 'import.review.text',
  video: 'import.review.video',
  manual: null,
};

function hostOf(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

/** Review an imported (or blank) draft, choose a cookbook, then save. */
export default function ImportReviewScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ bookId?: string }>();
  const [pending] = useState(() => importDraftStore.get());
  const { books } = useBooks();
  const [chosenBookId, setBookId] = useState<string | null>(pending?.bookId ?? params.bookId ?? null);
  // With exactly one cookbook there is nothing to choose.
  const bookId = chosenBookId ?? (books.length === 1 ? books[0].id : null);
  const [bookError, setBookError] = useState<string | undefined>();

  const hints = useMemo(() => (pending && pending.method !== 'manual' ? confidenceHints(pending.draft) : {}), [pending]);

  const handleSubmit = useCallback(
    async (values: RecipeFormValues) => {
      if (!pending) return { error: new Error(t('import.review.nothing')) };
      if (!bookId) {
        setBookError(t('import.review.chooseBook'));
        return { error: new Error(t('import.review.chooseBookAbove')) };
      }
      const result = await recipeService.createRecipe({
        bookId,
        ...values,
        sourceType: pending.method === 'manual' && !pending.draft.sourceUrl ? 'manual' : pending.draft.sourceType ?? 'manual',
        sourceUrl: pending.draft.sourceUrl,
      });
      if (result.error || !result.data) return { error: result.error ?? new Error(t('editor.saveFailed')) };

      const created = result.data;
      queryClient.setQueryData<Recipe[]>(recipesQueryKey(bookId), (previous) => (previous ? [created, ...previous] : previous));
      queryClient.setQueryData(recipeQueryKey(created.id), created);
      queryClient.invalidateQueries({ queryKey: recipesQueryKey(bookId) });
      queryClient.invalidateQueries({ queryKey: ['recipe-count'] });
      queryClient.invalidateQueries({ queryKey: ['recipe-search'] });
      importDraftStore.clear();
      router.dismissTo({ pathname: '/recipes/[id]', params: { id: created.id } });
      return { error: null };
    },
    [bookId, pending, queryClient, router, t]
  );

  const handleClose = useCallback(async () => {
    const leave = await confirmAction({
      title: t('import.review.discardTitle'),
      message: t('import.review.discardText'),
      confirmLabel: t('import.review.discard'),
      cancelLabel: t('import.review.keepEditing'),
      destructive: true,
    });
    if (!leave) return;
    importDraftStore.clear();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router, t]);

  if (!pending) return <Redirect href="/import" />;

  const { draft, method } = pending;
  const source = hostOf(draft.sourceUrl);
  const note = METHOD_NOTES[method];
  const isManual = method === 'manual';

  return (
    <SafeAreaView style={styles.safeArea}>
      <RecipeEditor
        presentation="screen"
        bookId={bookId ?? ''}
        initialValues={{
          title: draft.title,
          ingredients: draft.ingredients,
          instructions: draft.instructions,
          prepTime: draft.prepTime,
          difficulty: draft.difficulty,
          tags: draft.tags ?? [],
        }}
        kicker={isManual ? t('import.review.kickerManual') : t('import.review.kickerImport')}
        heading={isManual ? t('import.review.headingManual') : t('import.review.headingImport')}
        submitLabel={t('import.review.save')}
        fieldHints={hints}
        closeOnSuccess={false}
        onClose={handleClose}
        onSubmit={handleSubmit}
        headerSlot={
          <View>
            {note || source ? (
              <View style={styles.sourceNote} testID="import-source-note">
                {note ? (
                  <Text variant="bodySmall" style={styles.sourceText}>
                    {t(note)}
                  </Text>
                ) : null}
                {pending.draft.tags?.length ? (
                  <Text variant="caption" style={styles.sourceHost}>
                    {t('import.review.suggestedTags')}
                  </Text>
                ) : null}
                {source ? (
                  <Text variant="caption" style={styles.sourceHost}>
                    {t('import.review.source', { host: source })}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <BookPicker
              selectedBookId={bookId}
              onSelect={(id) => {
                setBookId(id);
                setBookError(undefined);
              }}
              error={bookError}
            />
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
  sourceNote: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.md,
  },
  sourceText: { color: Colors.ink },
  sourceHost: { color: Colors.muted, marginTop: 4 },
}));
