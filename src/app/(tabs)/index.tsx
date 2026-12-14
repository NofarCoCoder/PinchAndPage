import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import { Button } from '@/components/ui/Button';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Typography, themedStyles , glass, sheen } from '@/theme';
import { SearchField } from '@/components/ui/SearchField';
import { showMessage } from '@/lib/dialogs';
import { tapFeedback } from '@/lib/haptics';
import { useAuth } from '@/features/auth';
import {
  BookCover,
  BookFormModal,
  arrangeShelf,
  inMyOrder,
  moveInOrder,
  useBooks,
  useShelfPrefs,
  type BookFormValues,
  type ShelfSort,
} from '@/features/books';
import { recipeService, recipeCountQueryKey } from '@/features/recipes';
import { OfflineBanner } from '@/features/cooking';
import { useDisplayName } from '@/features/settings';
import { useLayoutDirection } from '@/i18n';
import type { Book } from '@/shared/types';
import { BulkImportButtons } from '@/features/import/components/BulkImportButton';

/** "Good morning / afternoon / evening" by the phone's clock. */
function greetingKey(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'library.greetingMorning';
  if (hour >= 12 && hour < 18) return 'library.greetingAfternoon';
  return 'library.greetingEvening';
}

/** The library: a greeting, the "add a recipe" action and the shelf of cloth-bound cookbooks. */
export default function HomeScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const name = useDisplayName();
  const { books, isLoading: isBooksLoading, createBook, toggleFavorite, saveOrder } = useBooks();
  const [prefs, setPrefs] = useShelfPrefs();
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [arranging, setArranging] = useState(false);
  const shelf = useMemo(
    () => arrangeShelf(books, { sort: prefs.sort, query, favoritesOnly, language: i18n.language }),
    [books, prefs.sort, query, favoritesOnly, i18n.language]
  );
  const { data: totalRecipes = 0 } = useQuery({
    queryKey: recipeCountQueryKey(user?.id),
    queryFn: () => recipeService.countTotalRecipes(),
    enabled: !!user,
  });
  const [isBookFormVisible, setIsBookFormVisible] = useState(false);

  const handleCreateBook = useCallback(
    async (values: BookFormValues) => {
      const result = await createBook({
        title: values.title,
        description: values.description,
        coverImageUrl: values.coverImageUrl,
        coverStyle: values.coverStyle,
      });
      return { error: result.error };
    },
    [createBook]
  );

  const { width } = useWindowDimensions();
  const direction = useLayoutDirection();
  // Phone: two covers per row; tablet / wide web: three or four.
  const columns = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const tileWidth = `${100 / columns}%` as const;

  const heartButton = (book: Book, style: object, size: number) => (
    <Pressable
      onPress={() => {
        tapFeedback();
        void toggleFavorite(book.id);
      }}
      hitSlop={6}
      style={({ pressed }) => [style, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ selected: book.isFavorite }} aria-pressed={book.isFavorite}
      accessibilityLabel={t(book.isFavorite ? 'library.unfavorite' : 'library.favorite', { title: book.title })}
      testID={`book-favorite-${book.id}`}
    >
      <Ionicons
        name={book.isFavorite ? 'heart' : 'heart-outline'}
        size={size}
        color={style === styles.coverHeart ? Colors.onAccent : book.isFavorite ? Colors.accent : Colors.muted}
      />
    </Pressable>
  );

  // A cover shows only what its owner designed: no title is added under it.
  const renderBook = (book: Book) => {
    return (
      <View key={book.id} style={[styles.bookCell, { width: tileWidth }]}>
        <PressableScale
          onPress={() => router.push(`/books/${book.id}` as never)}
          accessibilityRole="button"
          accessibilityLabel={t('library.openBook', { title: book.title })}
          testID={`book-tile-${book.id}`}
          scale={0.96}
        >
          <BookCover book={book} />
          {book.description ? (
            <Text variant="caption" style={styles.bookDescription} numberOfLines={1}>
              {book.description}
            </Text>
          ) : null}
        </PressableScale>
        {heartButton(book, styles.coverHeart, 16)}
      </View>
    );
  };

  const renderRow = (book: Book) => (
    <View key={book.id} style={styles.listRow}>
      <PressableScale
        onPress={() => router.push(`/books/${book.id}` as never)}
        style={styles.listMain}
        accessibilityRole="button"
        accessibilityLabel={t('library.openBook', { title: book.title })}
        testID={`book-row-${book.id}`}
      >
        <BookCover book={book} style={styles.listCover} />
        <View style={styles.listText}>
          <Text variant="h3" style={styles.inkText} numberOfLines={2}>
            {book.title}
          </Text>
          {book.description ? (
            <Text variant="bodySmall" style={styles.muted} numberOfLines={2}>
              {book.description}
            </Text>
          ) : null}
        </View>
      </PressableScale>
      {heartButton(book, styles.rowHeart, 22)}
    </View>
  );

  // Arrange: the whole shelf in "my order", one row per book with up/down buttons.
  const ordered = inMyOrder(books);
  const move = async (id: string, step: -1 | 1) => {
    tapFeedback();
    const result = await saveOrder(moveInOrder(books, id, step));
    if (result.error) showMessage(t('library.arrange'), t('library.orderFailed'));
  };
  const renderArrangeRow = (book: Book, index: number) => (
    <View key={book.id} style={styles.arrangeRow} testID={`arrange-row-${index}`}>
      <BookCover book={book} style={styles.arrangeCover} />
      <Text variant="bodyMedium" style={[styles.inkText, styles.arrangeTitle]} numberOfLines={2}>
        {book.title}
      </Text>
      <Pressable
        onPress={() => void move(book.id, -1)}
        disabled={index === 0}
        style={({ pressed }) => [styles.moveButton, index === 0 && styles.moveDisabled, pressed && styles.pressedFill]}
        accessibilityRole="button"
        accessibilityLabel={t('library.moveUp', { title: book.title })}
        testID={`arrange-up-${book.id}`}
      >
        <Ionicons name="chevron-up" size={20} color={Colors.accent} />
      </Pressable>
      <Pressable
        onPress={() => void move(book.id, 1)}
        disabled={index === ordered.length - 1}
        style={({ pressed }) => [
          styles.moveButton,
          index === ordered.length - 1 && styles.moveDisabled,
          pressed && styles.pressedFill,
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('library.moveDown', { title: book.title })}
        testID={`arrange-down-${book.id}`}
      >
        <Ionicons name="chevron-down" size={20} color={Colors.accent} />
      </Pressable>
    </View>
  );

  // One choice at a time: an order, or favorites only (shown in your own order).
  const sortChip = (sort: ShelfSort) => {
    const selected = !favoritesOnly && prefs.sort === sort;
    return (
      <Pressable
        key={sort}
        onPress={() => {
          tapFeedback();
          setFavoritesOnly(false);
          setPrefs({ sort });
        }}
        style={[styles.chip, selected && styles.chipSelected]}
        accessibilityRole="radio"
        accessibilityState={{ selected }} aria-checked={selected}
        testID={`shelf-sort-${sort}`}
      >
        <Text variant="bodySmall" style={[styles.chipText, selected && styles.chipTextSelected]}>
          {t(`library.sort.${sort}`)}
        </Text>
      </Pressable>
    );
  };

  const trimmedQuery = query.trim();

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message={t('library.offline')} />

        <View style={styles.header}>
          <Text variant="h1" style={styles.greeting} testID="library-greeting">
            {t(greetingKey(), { name })}
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {isBooksLoading ? t('library.subtitle') : t('library.statsLine', {
                  books: t('library.bookCount', { count: books.length }),
                  recipes: t('library.recipeCount', { count: totalRecipes }),
                })}
          </Text>
        </View>

        {/* The main action, quietly: one row that opens the import options. */}
        <Pressable
          onPress={() => router.push('/import')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.addRow, pressed && styles.addRowPressed]}
          testID="library-add-recipe"
        >
          <View style={styles.addIcon}>
            <Ionicons name="add" size={26} color={Colors.onAccent} />
          </View>
          <View style={styles.addText}>
            <Text variant="h3" style={styles.addTitle}>
              {t('library.addTitle')}
            </Text>
            <Text variant="bodySmall" style={styles.addSubtitle}>
              {t('library.addSubtitle')}
            </Text>
          </View>
          <Ionicons name={direction === 'rtl' ? 'chevron-back' : 'chevron-forward'} size={20} color={Colors.onAccent} />
        </Pressable>

        {/* Photos being read in the background, and recently finished batches. */}
        <BulkImportButtons />

        <View style={styles.shelfHeader}>
          <View style={styles.shelfHeading}>
            <Text variant="h2" style={styles.inkText} accessibilityRole="header">
              {t('library.shelvesTitle')}
            </Text>
            {books.length ? (
              <Text variant="bodySmall" style={styles.muted}>
                {t('library.shelvesSubtitle')}
              </Text>
            ) : null}
          </View>
          <Button label={t('library.newBook')} variant="outline" onPress={() => setIsBookFormVisible(true)} />
        </View>

        {isBooksLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.muted}>
              {t('library.loadingBooks')}
            </Text>
          </View>
        ) : books.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="book-outline" size={36} color={Colors.accent} />
            <Text variant="h3" style={styles.inkText}>
              {t('library.emptyTitle')}
            </Text>
            <Text variant="bodyMedium" style={[styles.muted, styles.center]}>
              {t('library.emptyText')}
            </Text>
            <Button label={t('library.emptyButton')} variant="secondary" onPress={() => setIsBookFormVisible(true)} />
          </View>
        ) : arranging ? (
          <View style={styles.arrange} testID="shelf-arrange">
            <View style={styles.arrangeHead}>
              <Text variant="bodySmall" style={[styles.muted, styles.flex]}>
                {t('library.arrangeHint')}
              </Text>
              <Button
                label={t('library.arrangeDone')}
                variant="primary"
                onPress={() => setArranging(false)}
                testID="shelf-arrange-done"
              />
            </View>
            {ordered.map(renderArrangeRow)}
          </View>
        ) : (
          <>
            <View style={styles.tools}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder={t('library.searchPlaceholder')}
                testID="library-search"
              />
              <View style={styles.toolRow}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chips}
                  accessibilityRole="radiogroup"
                  accessibilityLabel={t('library.sortLabel')}
                >
                  {(['mine', 'newest', 'title'] as const).map(sortChip)}
                  <Pressable
                    onPress={() => {
                      tapFeedback();
                      // Favorites is one of the choices: picking it again goes back to your order.
                      if (favoritesOnly) setFavoritesOnly(false);
                      else {
                        setFavoritesOnly(true);
                        setPrefs({ sort: 'mine' });
                      }
                    }}
                    style={[styles.chip, styles.heartChip, favoritesOnly && styles.chipSelected]}
                    accessibilityRole="radio"
                    accessibilityLabel={t('library.favoritesOnly')}
                    accessibilityState={{ selected: favoritesOnly }} aria-checked={favoritesOnly}
                    hitSlop={4}
                    testID="shelf-favorites"
                  >
                    <Ionicons
                      name={favoritesOnly ? 'heart' : 'heart-outline'}
                      size={17}
                      color={favoritesOnly ? Colors.onAccent : Colors.accent}
                    />
                  </Pressable>
                </ScrollView>
                <Pressable
                  onPress={() => {
                    tapFeedback();
                    setPrefs({ view: prefs.view === 'grid' ? 'list' : 'grid' });
                  }}
                  style={({ pressed }) => [styles.iconTool, pressed && styles.pressedFill]}
                  accessibilityRole="button"
                  accessibilityLabel={prefs.view === 'grid' ? t('library.viewList') : t('library.viewGrid')}
                  testID="shelf-view-toggle"
                >
                  <Ionicons name={prefs.view === 'grid' ? 'list' : 'grid-outline'} size={20} color={Colors.ink} />
                </Pressable>
                {books.length > 1 ? (
                  <Pressable
                    onPress={() => {
                      tapFeedback();
                      setQuery('');
                      setFavoritesOnly(false);
                      setPrefs({ sort: 'mine' });
                      setArranging(true);
                    }}
                    style={({ pressed }) => [styles.iconTool, pressed && styles.pressedFill]}
                    accessibilityRole="button"
                    accessibilityLabel={t('library.arrange')}
                    testID="shelf-arrange"
                  >
                    <Ionicons name="swap-vertical" size={20} color={Colors.ink} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {shelf.length === 0 ? (
              <View style={styles.noMatches} testID="shelf-empty">
                <Text variant="bodyMedium" style={[styles.muted, styles.center]}>
                  {trimmedQuery
                    ? t('library.noMatches', { query: trimmedQuery })
                    : t('library.noFavorites')}
                </Text>
              </View>
            ) : prefs.view === 'grid' ? (
              <View style={styles.grid} testID="books-grid">
                {shelf.map(renderBook)}
              </View>
            ) : (
              <View style={styles.list} testID="books-list">
                {shelf.map(renderRow)}
              </View>
            )}

            {trimmedQuery ? (
              <Pressable
                onPress={() => router.push({ pathname: '/search', params: { q: trimmedQuery } } as never)}
                style={({ pressed }) => [styles.searchRecipes, pressed && styles.pressedFill]}
                accessibilityRole="button"
                testID="library-search-recipes"
              >
                <Ionicons name="search" size={18} color={Colors.accent} />
                <Text variant="bodyMedium" style={styles.searchRecipesText}>
                  {t('library.searchRecipes', { query: trimmedQuery })}
                </Text>
                <Ionicons name={direction === 'rtl' ? 'chevron-back' : 'chevron-forward'} size={18} color={Colors.accent} />
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>

      <BookFormModal
        visible={isBookFormVisible}
        mode="create"
        onClose={() => setIsBookFormVisible(false)}
        onSubmit={handleCreateBook}
      />
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors, Shadows) => ({
  safeArea: { flex: 1 },
  container: {
    paddingHorizontal: Typography.spacing.md,
    paddingTop: Typography.spacing.sm,
    paddingBottom: Typography.spacing.xxl,
    gap: Typography.spacing.lg,
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
  },
  header: { gap: 2 },
  greeting: { color: Colors.ink },
  muted: { color: Colors.muted },
  center: { textAlign: 'center' },
  inkText: { color: Colors.ink },

  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    paddingVertical: Typography.spacing.md,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.lg,
    borderCurve: 'continuous',
    backgroundColor: Colors.accent,
    ...sheen(Colors),
    boxShadow: Shadows.soft,
  },
  addRowPressed: { backgroundColor: Colors.buttonPrimary },
  addIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { flex: 1, gap: 2 },
  addTitle: { color: Colors.onAccent },
  addSubtitle: { color: Colors.onAccent, opacity: 0.75 },

  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Typography.spacing.md,
  },
  shelfHeading: { flexShrink: 1 },

  loading: { alignItems: 'center', paddingVertical: Typography.spacing.xl, gap: Typography.spacing.sm },
  empty: {
    alignItems: 'center',
    gap: Typography.spacing.sm,
    paddingVertical: Typography.spacing.xl,
    paddingHorizontal: Typography.spacing.lg,
    borderRadius: Typography.radius.lg,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Typography.spacing.sm },
  bookCell: { padding: Typography.spacing.sm, position: 'relative' },
  coverHeart: {
    position: 'absolute',
    top: Typography.spacing.sm + 6,
    end: Typography.spacing.sm + 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(23, 26, 38, 0.45)',
  },
  pressed: { opacity: 0.7 },
  pressedFill: { backgroundColor: Colors.accentSoft },
  flex: { flex: 1 },

  tools: { gap: Typography.spacing.sm },
  toolRow: { flexDirection: 'row', alignItems: 'center', gap: Typography.spacing.xs },
  chips: { gap: Typography.spacing.xs, paddingEnd: Typography.spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: Typography.radius.pill,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  // The favorites filter is a heart alone, so it is a round chip.
  heartChip: {
    paddingHorizontal: 0,
    width: 36,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { color: Colors.ink, fontWeight: '600' },
  chipTextSelected: { color: Colors.onAccent },
  iconTool: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noMatches: { paddingVertical: Typography.spacing.lg, paddingHorizontal: Typography.spacing.md },
  searchRecipes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 48,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  searchRecipesText: { flex: 1, color: Colors.accent, fontWeight: '600' },

  list: { gap: Typography.spacing.sm },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.xs,
    padding: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  listMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Typography.spacing.md },
  listCover: { width: 54, boxShadow: Shadows.soft },
  listText: { flex: 1, gap: 2 },
  rowHeart: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },

  arrange: { gap: Typography.spacing.sm },
  arrangeHead: { flexDirection: 'row', alignItems: 'center', gap: Typography.spacing.md },
  arrangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    padding: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  arrangeCover: { width: 40, boxShadow: 'none' },
  arrangeTitle: { flex: 1 },
  moveButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.accentSoft,
  },
  moveDisabled: { opacity: 0.35 },
  bookDescription: { color: Colors.muted, marginTop: Typography.spacing.sm },
}));
