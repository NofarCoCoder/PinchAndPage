import { BackLink } from '@/components/ui/BackLink';
import { ShareButton } from '@/features/share';
import React, { useCallback, useMemo, useState } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import { displayRecipeTime } from '@/lib/time';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors, Typography, themedStyles, wash } from '@/theme';
import { confirmAction, showMessage } from '@/lib/dialogs';
import {
  BookCover,
  BookFormModal,
  ContentsPage,
  RecipeSquares,
  bookOrder,
  useBook,
  useBooks,
  useRecipeView,
  type BookFormValues,
  type RecipeView,
} from '@/features/books';
import { SearchField } from '@/components/ui/SearchField';
import { searchRecipesLocally } from '@/features/search';
import { tapFeedback } from '@/lib/haptics';
import { TagList, useRecipes } from '@/features/recipes';
import { useTranslation } from 'react-i18next';
import { OfflineBanner } from '@/features/cooking';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const { book, isLoading: isBookLoading, error: bookError } = useBook(id);
  const { updateBook, deleteBook, toggleFavorite: toggleBookFavorite } = useBooks();
  const {
    recipes,
    isLoading: isRecipesLoading,
    toggleFavorite,
    setTileColor,
  } = useRecipes(id);

  const [isEditBookVisible, setIsEditBookVisible] = useState(false);
  const [query, setQuery] = useState('');
  const [view, setView] = useRecipeView();
  const [listWidth, setListWidth] = useState(0);
  // Page numbers follow book order, so the contents page matches the book reader.
  const pageNumbers = useMemo(() => new Map(bookOrder(recipes).map((recipe, index) => [recipe.id, index + 1])), [recipes]);
  const trimmedQuery = query.trim();
  // Title, ingredient and tag matches; the whole index when the box is empty.
  const shownRecipes = useMemo(
    () => (trimmedQuery ? searchRecipesLocally(recipes, trimmedQuery, [], recipes.length) : recipes),
    [recipes, trimmedQuery]
  );

  const handleUpdateBook = useCallback(
    async (values: BookFormValues) => {
      if (!id) return { error: new Error(t('book.missingId')) };
      const result = await updateBook(id, {
        title: values.title,
        description: values.description ?? '',
        coverImageUrl: values.coverImageUrl ?? '',
        coverStyle: values.coverStyle,
      });
      return { error: result.error };
    },
    [id, updateBook, t]
  );


  const handleDeleteBook = async () => {
    if (!id) return;
    const confirmed = await confirmAction({
      title: t('book.deleteTitle'),
      message: t('book.deleteMessage', { title: book?.title ?? '' }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!confirmed) return;

    const result = await deleteBook(id);
    if (result.error) {
      showMessage(t('book.deleteFailed'), result.error.message || t('common.tryAgain'));
    } else {
      router.replace('/' as any);
    }
  };

  if (isBookLoading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text variant="bodySmall" style={styles.loadingText}>{t('book.loading')}</Text>
      </SafeAreaView>
    );
  }

  if (!book) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text variant="h2" style={styles.errorTitle}>{t('book.notFoundTitle')}</Text>
        <Text variant="bodyMedium" style={styles.errorSubtitle}>
          {bookError?.message || t('book.notFoundText')}
        </Text>
        <Button label={t('book.returnToDesk')} variant="primary" onPress={() => router.replace('/' as any)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message={t('book.offline')} />
        <View style={styles.navBar}>
          <BackLink onPress={() => router.back()} label={t('book.back')} accessibilityLabel={t('book.backLabel')} />
          <View style={styles.navActions}>
            <ShareButton kind="book" targetId={book.id} title={book.title} />
            <Pressable
              onPress={() => setIsEditBookVisible(true)}
              style={styles.editVolumeButton}
              accessibilityRole="button"
              accessibilityLabel={t('book.editLabel')}
            >
              <Text variant="caption" style={styles.editVolumeText}>{t('common.edit')}</Text>
            </Pressable>
            <Pressable
              onPress={handleDeleteBook}
              style={styles.deleteVolumeButton}
              accessibilityRole="button"
              accessibilityLabel={t('book.deleteLabel')}
            >
              <Text variant="caption" style={styles.deleteVolumeText}>{t('book.deleteButton')}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.volumeCard}>
          <Pressable
            onPress={() => setIsEditBookVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t('book.editCover')}
            style={styles.volumeCoverWrap}
            testID="book-cover"
          >
            <BookCover book={book} />
          </Pressable>
          <View style={styles.volumeDetails}>
            <View style={styles.volumeTitleRow}>
              <Text variant="h1" style={[styles.volumeTitle, styles.flex]}>{book.title}</Text>
              <Pressable
                onPress={() => {
                  tapFeedback();
                  void toggleBookFavorite(book.id);
                }}
                hitSlop={6}
                style={styles.heartButton}
                accessibilityRole="button"
                accessibilityState={{ selected: book.isFavorite }} aria-pressed={book.isFavorite}
                accessibilityLabel={book.isFavorite ? t('book.unfavorite') : t('book.favorite')}
                testID="book-favorite"
              >
                <Ionicons
                  name={book.isFavorite ? 'heart' : 'heart-outline'}
                  size={26}
                  color={book.isFavorite ? Colors.accent : Colors.muted}
                />
              </Pressable>
            </View>
            {book.description ? (
              <Text variant="bodyMedium" style={styles.volumeDescription}>
                {book.description}
              </Text>
            ) : null}
            <Text variant="caption" style={styles.volumeMeta}>
              {t('book.meta', { date: new Date(book.createdAt).toLocaleDateString(i18n.language), count: recipes.length })}
            </Text>
          </View>
        </View>

        <View style={styles.recipesSectionHeader}>
          <View>
            <Text variant="h2" style={styles.recipesSectionTitle}>{t('book.indexTitle')}</Text>
            <Text variant="bodySmall" style={styles.recipesSectionSubtitle}>
              {t('book.indexSubtitle')}
            </Text>
          </View>
          <Button
            label={t('library.addButton')}
            variant="primary"
            onPress={() => router.push({ pathname: '/import', params: { bookId: id } })}
            style={styles.addRecipeButton}
            testID="book-add-recipe"
          />
        </View>

        {isRecipesLoading ? (
          <View style={styles.recipesLoading}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.loadingText}>{t('book.loadingRecipes')}</Text>
          </View>
        ) : recipes.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text variant="h3" style={styles.emptyTitle}>{t('book.emptyTitle')}</Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              {t('book.emptyText')}
            </Text>
            <Button
              label={t('book.emptyButton')}
              variant="outline"
              onPress={() => router.push({ pathname: '/import', params: { bookId: id } })}
            />
          </Card>
        ) : (
          <View style={styles.recipesList} onLayout={(event) => setListWidth(event.nativeEvent.layout.width)}>
            {/* How to show the recipes, and the book reader */}
            <View style={styles.viewRow}>
              <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={t('book.view.label')}>
                {(
                  [
                    ['list', 'list'],
                    ['contents', 'reader-outline'],
                    ['squares', 'grid-outline'],
                  ] as [RecipeView, React.ComponentProps<typeof Ionicons>['name']][]
                ).map(([option, icon]) => {
                  const selected = view === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => {
                        tapFeedback();
                        setView(option);
                      }}
                      style={[styles.segment, selected && styles.segmentSelected]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }} aria-checked={selected}
                      testID={`recipe-view-${option}`}
                    >
                      <Ionicons name={icon} size={16} color={Colors.ink} />
                      <Text variant="bodySmall" style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                        {t(`book.view.${option}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <PressableScale
              onPress={() => router.push(`/read/${id}` as never)}
              style={styles.readRow}
              accessibilityRole="button"
              testID="book-read"
            >
              <Ionicons name="book-outline" size={20} color={Colors.onDeep} />
              <Text variant="bodyMedium" style={styles.readText}>
                {t('book.view.read')}
              </Text>
              <Ionicons name={i18n.language.startsWith('he') ? 'chevron-back' : 'chevron-forward'} size={18} color={Colors.onDeep} />
            </PressableScale>

            {recipes.length > 1 ? (
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder={t('book.searchPlaceholder')}
                testID="book-search"
              />
            ) : null}
            {trimmedQuery ? (
              <Text variant="caption" style={styles.volumeMeta} testID="book-search-count">
                {shownRecipes.length
                  ? t('book.matchCount', { count: shownRecipes.length })
                  : t('book.noMatches', { query: trimmedQuery })}
              </Text>
            ) : null}
            {view === 'contents' && shownRecipes.length ? (
              <ContentsPage
                recipes={bookOrder(shownRecipes)}
                pageOf={(recipe) => pageNumbers.get(recipe.id) ?? 0}
                onOpen={(recipe) => router.push(`/recipes/${recipe.id}` as never)}
                testID="book-contents"
              />
            ) : null}
            {view === 'squares' && shownRecipes.length ? (
              <>
                <Text variant="caption" style={styles.volumeMeta}>
                  {t('book.squaresHint')}
                </Text>
                <RecipeSquares
                  recipes={shownRecipes}
                  width={listWidth}
                  onOpen={(recipe) => router.push(`/recipes/${recipe.id}` as never)}
                  onColor={async (recipe, color) => {
                    const result = await setTileColor(recipe.id, color);
                    if (result.error) showMessage(t('book.view.squares'), t('book.tileColorFailed'));
                  }}
                />
              </>
            ) : null}
            {view === 'list' && shownRecipes.map((recipe) => (
              <PressableScale
                key={recipe.id}
                onPress={() => router.push(`/recipes/${recipe.id}` as any)}
                style={styles.recipeCardPressable}
                accessibilityRole="button"
              >
                <Card style={styles.recipeCard}>
                  <View style={styles.recipeHeader}>
                    <Text variant="h3" style={styles.recipeTitle}>{recipe.title}</Text>
                    <Pressable
                      onPress={(event) => {
                        event.stopPropagation();
                        toggleFavorite(recipe.id, recipe.isFavorite);
                      }}
                      style={styles.starButton}
                      accessibilityRole="button"
                      accessibilityLabel={recipe.isFavorite ? t('book.unfavorite') : t('book.favorite')}
                    >
                      <Ionicons
                        name={recipe.isFavorite ? 'heart' : 'heart-outline'}
                        size={26}
                        color={recipe.isFavorite ? Colors.accent : Colors.muted}
                      />
                    </Pressable>
                  </View>

                  <View style={styles.recipeTagsRow}>
                    {recipe.needsReview ? (
                      <View style={styles.reviewBadge} testID={`recipe-needs-review-${recipe.id}`}>
                        <Text variant="caption" style={styles.reviewBadgeText}>{t('review.badge')}</Text>
                      </View>
                    ) : null}
                    {recipe.difficulty ? (
                      <View style={styles.tagBadge}>
                        <Text variant="caption" style={styles.tagText}>{t(`difficulty.${recipe.difficulty}`)}</Text>
                      </View>
                    ) : null}
                    {recipe.prepTime ? (
                      <View style={styles.tagBadge}>
                        <Text variant="caption" style={styles.tagText}>{displayRecipeTime(recipe.prepTime, t)}</Text>
                      </View>
                    ) : null}
                    <Text variant="caption" style={styles.recipeIngredientsCount}>
                      {t('book.ingredients', { count: recipe.ingredients.length })}
                    </Text>
                  </View>
                  <TagList tags={recipe.tags ?? []} limit={5} style={styles.recipeTagList} />
                </Card>
              </PressableScale>
            ))}
          </View>
        )}
      </ScrollView>

      <BookFormModal
        visible={isEditBookVisible}
        mode="edit"
        initialBook={book}
        onClose={() => setIsEditBookVisible(false)}
        onSubmit={handleUpdateBook}
      />
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  recipeTagList: {
    marginTop: Typography.spacing.sm,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.lg,
    // On a computer the page keeps a comfortable width instead of stretching across the screen.
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
    justifyContent: 'center',
    alignItems: 'center',
    padding: Typography.spacing.lg,
  },
  loadingText: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
  },
  errorTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  errorSubtitle: {
    color: Colors.muted,
    textAlign: 'center',
    marginBottom: Typography.spacing.lg,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  backButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingRight: Typography.spacing.sm,
  },
  backButtonText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
  },
  editVolumeButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  editVolumeText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  deleteVolumeButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  deleteVolumeText: {
    color: Colors.muted,
  },
  volumeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.lg,
    marginBottom: Typography.spacing.xl,
  },
  viewRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // An iOS segmented control.
  segments: {
    flex: 1,
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 32,
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  segmentSelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  segmentText: {
    color: Colors.ink,
    fontWeight: '500',
  },
  segmentTextSelected: {
    color: Colors.ink,
  },
  readRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 50,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.accentDeep,
  },
  readText: {
    flex: 1,
    color: Colors.onDeep,
    fontWeight: '600',
  },
  volumeCoverWrap: {
    width: 112,
  },
  volumeTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.xs,
  },
  heartButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  volumeDetails: {
    flex: 1,
  },
  volumeTitle: {
    color: Colors.ink,
    marginVertical: Typography.spacing.xs,
  },
  volumeDescription: {
    color: Colors.muted,
    marginBottom: Typography.spacing.sm,
  },
  volumeMeta: {
    color: Colors.muted,
  },
  recipesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  recipesSectionTitle: {
    color: Colors.ink,
  },
  recipesSectionSubtitle: {
    color: Colors.muted,
  },
  addRecipeButton: {
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.md,
  },
  recipesLoading: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
  },
  recipesList: {
    gap: Typography.spacing.md,
    marginBottom: Typography.spacing.xl,
  },
  recipeCardPressable: {
    borderRadius: 12,
  },
  recipeCard: {
    padding: Typography.spacing.md,
    minHeight: 80,
  },
  recipeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Typography.spacing.xs,
  },
  recipeTitle: {
    flex: 1,
    color: Colors.ink,
    marginRight: Typography.spacing.sm,
  },
  starButton: {
    padding: Typography.spacing.xs,
    minWidth: 32,
    alignItems: 'center',
  },
  starText: {
    fontSize: 22,
    color: Colors.border,
  },
  starActive: {
    color: Colors.star,
  },
  recipeTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.xs,
  },
  // "Check me": read from a photo in bulk and not checked yet.
  reviewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
    backgroundColor: Colors.notice,
  },
  reviewBadgeText: {
    color: Colors.noticeInk,
    fontWeight: '700',
  },
  tagBadge: {
    backgroundColor: Colors.buttonSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  recipeIngredientsCount: {
    color: Colors.muted,
    marginLeft: 'auto',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
    paddingHorizontal: Typography.spacing.lg,
  },
  emptyTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  emptySubtitle: {
    color: Colors.muted,
    textAlign: 'center',
    marginBottom: Typography.spacing.lg,
  },
}));
