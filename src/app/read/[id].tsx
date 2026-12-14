import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import {
  BookCover,
  BookmarkPanel,
  BookmarkRibbon,
  ContentsPage,
  bookOrder,
  bookmarkedPage,
  dishPhoto,
  useBook,
  useBooks,
} from '@/features/books';
import { useRecipes } from '@/features/recipes';
import { splitInstructions } from '@/features/cooking';
import { MediaImage } from '@/features/media';
import { useLayoutDirection } from '@/i18n';
import { tapFeedback } from '@/lib/haptics';
import { displayRecipeTime } from '@/lib/time';
import { Colors, Typography, themedStyles } from '@/theme';
import type { Recipe } from '@/shared/types';

type Page =
  | { kind: 'cover' }
  | { kind: 'contents' }
  | { kind: 'recipe'; recipe: Recipe; number: number }
  | { kind: 'end' };

const TURN_MS = 380;
const MAX_INGREDIENTS = 10;
const MAX_STEPS = 4;

/**
 * A cookbook as a book: the cover, the contents, one recipe per page and a last
 * page. Swipe or tap the arrows and the page turns on its spine (left in
 * English, right in Hebrew). With Reduce Motion on, pages simply change.
 */
export default function BookReaderScreen() {
  const { id, page: startPage } = useLocalSearchParams<{ id: string; page?: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const direction = useLayoutDirection();
  const rtl = direction === 'rtl';
  const reduceMotion = useReducedMotion();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const { book } = useBook(id);
  const { recipes, isLoading } = useRecipes(id);

  const pages = useMemo<Page[]>(
    () => [
      { kind: 'cover' },
      { kind: 'contents' },
      ...bookOrder(recipes).map((recipe, index) => ({ kind: 'recipe' as const, recipe, number: index + 1 })),
      { kind: 'end' },
    ],
    [recipes]
  );

  // Page n of the recipes is pages[n + 1] (after the cover and the contents).
  const [index, setIndex] = useState(() => {
    const requested = Number(startPage);
    return Number.isFinite(requested) && requested > 0 ? requested + 1 : 0;
  });
  const current = Math.min(index, pages.length - 1);

  // The ribbon: opening the book without a page goes to it once the recipes are in.
  const { setBookmark } = useBooks();
  const [bookmarkOpen, setBookmarkOpen] = useState(false);
  const [openedAtBookmark, setOpenedAtBookmark] = useState(() => Number(startPage) > 0);
  if (!openedAtBookmark && book && !isLoading) {
    setOpenedAtBookmark(true);
    const page = bookmarkedPage(recipes, book.bookmark);
    if (page) setIndex(page + 1);
  }
  const currentRecipeId = pages[current]?.kind === 'recipe' ? (pages[current] as { recipe: Recipe }).recipe.id : null;

  // The page: as big as fits, in a cover's 3:4 shape.
  const pageW = Math.min(screenW - 32, 520, (screenH - 170) * 0.75);
  const pageH = pageW * (4 / 3);

  // -1 … 0: the current page is turning forward; 0 … 1: the previous page is turning back.
  const turn = useSharedValue(0);

  const commit = useCallback(
    (step: number) => {
      setIndex((value) => Math.min(Math.max(value + step, 0), pages.length - 1));
    },
    [pages.length]
  );
  // Reset the turn as the new pages are laid out, so no frame shows the old page.
  useLayoutEffect(() => {
    turn.set(0);
  }, [current, turn]);

  const canBack = current > 0;
  const canForward = current < pages.length - 1;

  const turnPage = (step: 1 | -1) => {
    if ((step === 1 && !canForward) || (step === -1 && !canBack)) return;
    tapFeedback();
    if (reduceMotion) {
      commit(step);
      return;
    }
    turn.set(
      withTiming(step === 1 ? -1 : 1, { duration: TURN_MS, easing: Easing.out(Easing.cubic) }, (done) => {
        if (done) scheduleOnRN(commit, step);
      })
    );
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-14, 14])
    .onUpdate((event) => {
      // Positive = towards the previous page, in reading direction.
      const raw = (rtl ? -event.translationX : event.translationX) / pageW;
      turn.set(Math.min(canBack ? 1 : 0, Math.max(canForward ? -1 : 0, raw)));
    })
    .onEnd((event) => {
      const velocity = (rtl ? -event.velocityX : event.velocityX) / pageW;
      const value = turn.get();
      const forward = value < -0.3 || (value < 0 && velocity < -1.2);
      const back = value > 0.3 || (value > 0 && velocity > 1.2);
      if (forward || back) {
        const step = forward ? 1 : -1;
        turn.set(
          withTiming(forward ? -1 : 1, { duration: TURN_MS * 0.6 }, (done) => {
            if (done) scheduleOnRN(commit, step);
          })
        );
      } else {
        turn.set(withTiming(0, { duration: 200 }));
      }
    });

  // Rotate around the spine edge: shift the pivot from the middle to that edge.
  const spineShift = (rtl ? 1 : -1) * (pageW / 2);
  const sign = rtl ? -1 : 1;
  const currentStyle = useAnimatedStyle(() => {
    const angle = Math.min(0, turn.get()) * 180;
    return {
      // Past halfway the page shows its back; some platforms ignore backfaceVisibility on children.
      opacity: angle < -90 ? 0 : 1,
      transform: [
        { perspective: 1800 },
        { translateX: spineShift },
        { rotateY: `${sign * angle}deg` },
        { translateX: -spineShift },
      ],
    };
  });
  const previousStyle = useAnimatedStyle(() => {
    const angle = -180 + Math.max(0, turn.get()) * 180;
    return {
      opacity: angle < -90 ? 0 : 1,
      transform: [
        { perspective: 1800 },
        { translateX: spineShift },
        { rotateY: `${sign * angle}deg` },
        { translateX: -spineShift },
      ],
    };
  });
  // The turning page darkens a little as it lifts; the page below is shaded until uncovered.
  const currentShade = useAnimatedStyle(() => ({ opacity: interpolate(Math.min(0, turn.get()), [-1, 0], [0.35, 0]) }));
  const previousShade = useAnimatedStyle(() => ({ opacity: interpolate(Math.max(0, turn.get()), [0, 1], [0.35, 0]) }));
  const underShade = useAnimatedStyle(() => ({ opacity: interpolate(Math.min(0, turn.get()), [-1, 0], [0, 0.18]) }));

  const renderPage = (page: Page | undefined) => {
    if (!page || !book) return null;
    if (page.kind === 'cover') return <BookCover book={book} style={styles.coverPage} testID="reader-cover" />;
    const ribbon =
      page.kind === 'recipe' && book.bookmark?.recipeId === page.recipe.id ? (
        <BookmarkRibbon color={book.bookmark.color} style={styles.ribbon} />
      ) : null;
    return (
      <Paper rtl={rtl} ribbon={ribbon}>
        {page.kind === 'contents' ? (
          <ScrollView contentContainerStyle={styles.pageScroll} testID="reader-contents">
            <ContentsPage
              bare
              recipes={bookOrder(recipes)}
              onOpen={(_, number) => {
                tapFeedback();
                setIndex(number + 1);
              }}
            />
          </ScrollView>
        ) : page.kind === 'recipe' ? (
          <RecipePage
            recipe={page.recipe}
            number={page.number}
            onOpen={() => router.push(`/recipes/${page.recipe.id}` as never)}
            onCook={() => router.push(`/cook/${page.recipe.id}` as never)}
          />
        ) : (
          <View style={styles.endPage} testID="reader-end">
            <View style={styles.ornament} />
            <Text style={styles.endTitle}>{t('reader.end')}</Text>
            <Text variant="bodyMedium" style={styles.endText}>
              {t('reader.endText')}
            </Text>
          </View>
        )}
      </Paper>
    );
  };

  const pageNumberText =
    pages[current]?.kind === 'recipe'
      ? t('reader.pageOf', { page: (pages[current] as { number: number }).number, total: recipes.length })
      : '';

  return (
    <SafeAreaView style={styles.table}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('reader.close')}
          testID="reader-close"
        >
          <Ionicons name="close" size={24} color={Colors.ivory} />
        </Pressable>
        <Text variant="bodyMedium" style={styles.bookTitle} numberOfLines={1}>
          {book?.title ?? ''}
        </Text>
        <Pressable
          onPress={() => {
            tapFeedback();
            setBookmarkOpen(true);
          }}
          style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('bookmark.title')}
          testID="reader-bookmark-button"
        >
          <Ionicons
            name={book?.bookmark ? 'bookmark' : 'bookmark-outline'}
            size={21}
            color={book?.bookmark ? book.bookmark.color === '#1F1F1F' ? Colors.ivory : book.bookmark.color : Colors.ivory}
          />
        </Pressable>
        <Pressable
          onPress={() => {
            tapFeedback();
            setIndex(1);
          }}
          style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('reader.toContents')}
          testID="reader-contents-button"
        >
          <Ionicons name="list" size={22} color={Colors.ivory} />
        </Pressable>
      </View>

      <View style={styles.stage}>
        {!book || isLoading ? (
          <ActivityIndicator color={Colors.ivory} />
        ) : (
          <GestureDetector gesture={pan}>
            <View style={{ width: pageW, height: pageH }} testID="reader-page">
              {/* Each page keeps one view while it changes role (underneath → current →
                  turned away), so a page is never rebuilt when a turn ends and its
                  photo never flashes in again. Higher pages sit lower in the stack. */}
              {[current + 1, current, current - 1].map((pageIndex) => {
                const page = pages[pageIndex];
                if (!page) return null;
                const role = pageIndex > current ? 'under' : pageIndex === current ? 'current' : 'previous';
                return (
                  <Animated.View
                    key={`page-${pageIndex}`}
                    pointerEvents={role === 'previous' ? 'none' : 'auto'}
                    style={[
                      StyleSheet.absoluteFill,
                      role !== 'under' && styles.leaf,
                      role === 'current' ? currentStyle : role === 'previous' ? previousStyle : null,
                    ]}
                  >
                    {renderPage(page)}
                    <Animated.View
                      pointerEvents="none"
                      style={[styles.shade, role === 'under' ? underShade : role === 'current' ? currentShade : previousShade]}
                    />
                  </Animated.View>
                );
              })}
            </View>
          </GestureDetector>
        )}
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={() => turnPage(-1)}
          disabled={!canBack}
          style={({ pressed }) => [styles.arrow, !canBack && styles.arrowDisabled, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('reader.previous')}
          testID="reader-previous"
        >
          <Ionicons name={rtl ? 'chevron-forward' : 'chevron-back'} size={26} color={Colors.ivory} />
        </Pressable>
        <Text variant="bodySmall" style={styles.footerText} testID="reader-page-number">
          {pageNumberText || t('reader.swipeHint')}
        </Text>
        <Pressable
          onPress={() => turnPage(1)}
          disabled={!canForward}
          style={({ pressed }) => [styles.arrow, !canForward && styles.arrowDisabled, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('reader.next')}
          testID="reader-next"
        >
          <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={26} color={Colors.ivory} />
        </Pressable>
      </View>
      <BookmarkPanel
        visible={bookmarkOpen}
        bookmark={book?.bookmark}
        recipeId={currentRecipeId}
        onSave={(bookmark) => {
          setBookmarkOpen(false);
          if (book) void setBookmark(book.id, bookmark);
        }}
        onRemove={() => {
          setBookmarkOpen(false);
          if (book) void setBookmark(book.id, null);
        }}
        onClose={() => setBookmarkOpen(false)}
      />
    </SafeAreaView>
  );
}

/** A sheet of paper with its gutter shading on the spine side. */
function Paper({ children, rtl, ribbon }: { children: React.ReactNode; rtl: boolean; ribbon?: React.ReactNode }) {
  return (
    <View style={[styles.paper, rtl ? styles.paperRtl : styles.paperLtr]}>
      {children}
      {ribbon}
      <View pointerEvents="none" style={[styles.gutter, rtl ? styles.gutterRight : styles.gutterLeft]}>
        <View style={[styles.gutterBand, { opacity: 0.1 }]} />
        <View style={[styles.gutterBand, { opacity: 0.05 }]} />
        <View style={[styles.gutterBand, { opacity: 0.02 }]} />
      </View>
    </View>
  );
}

function RecipePage({
  recipe,
  number,
  onOpen,
  onCook,
}: {
  recipe: Recipe;
  number: number;
  onOpen: () => void;
  onCook: () => void;
}) {
  const { t } = useTranslation();
  const rtl = useLayoutDirection() === 'rtl';
  const photo = dishPhoto(recipe);
  const time = displayRecipeTime(recipe.prepTime, t);
  const difficulty = recipe.difficulty ? t(`difficulty.${recipe.difficulty}`) : '';
  const meta = [time, difficulty].filter(Boolean).join(', ');
  const steps = splitInstructions(recipe.instructions);
  const extra = recipe.ingredients.length - MAX_INGREDIENTS;
  return (
    <View style={styles.recipeSheet}>
    <ScrollView contentContainerStyle={[styles.pageScroll, styles.recipeScroll]} testID={`reader-recipe-${number}`}>
      {photo ? (
        <View style={styles.plate}>
          <MediaImage url={photo} style={styles.plateImage} contentFit="cover" />
        </View>
      ) : null}
      <Text autoDirection style={styles.recipeTitle} accessibilityRole="header">
        {recipe.title}
      </Text>
      <View style={styles.ornament} />
      {meta ? (
        <Text variant="bodySmall" style={styles.meta}>
          {meta}
        </Text>
      ) : null}

      {recipe.ingredients.length ? (
        <>
          <Text style={styles.sectionHeading}>{t('reader.ingredients')}</Text>
          {recipe.ingredients.slice(0, MAX_INGREDIENTS).map((line, i) => (
            <Text autoDirection key={`${i}-${line}`} variant="bodyMedium" style={styles.ingredient}>
              {line}
            </Text>
          ))}
          {extra > 0 ? (
            <Text variant="bodySmall" style={styles.more}>
              {t('reader.moreIngredients', { count: extra })}
            </Text>
          ) : null}
        </>
      ) : null}

      {steps.length ? (
        <>
          <Text style={styles.sectionHeading}>{t('reader.method')}</Text>
          {steps.slice(0, MAX_STEPS).map((step, i) => (
            <View key={`${i}-${step}`} style={styles.step}>
              <Text style={styles.stepNumber}>{i + 1}</Text>
              <Text autoDirection variant="bodyMedium" style={styles.stepText} numberOfLines={4}>
                {step}
              </Text>
            </View>
          ))}
        </>
      ) : null}

    </ScrollView>
      {/* Open and cook: two small circles in the page's outer top corner. */}
      <View style={[styles.pageActions, rtl ? styles.pageActionsRtl : styles.pageActionsLtr]}>
        <Pressable
          onPress={onOpen}
          style={({ pressed }) => [styles.pageAction, pressed && styles.pageActionPressed]}
          accessibilityRole="button"
          accessibilityLabel={t('reader.openRecipe')}
          hitSlop={6}
          testID="reader-open-recipe"
        >
          <Ionicons name="eye-outline" size={17} color={Colors.accent} />
        </Pressable>
        <Pressable
          onPress={onCook}
          style={({ pressed }) => [styles.pageAction, styles.pageActionCook, pressed && styles.pageActionPressed]}
          accessibilityRole="button"
          accessibilityLabel={t('reader.startCooking')}
          hitSlop={6}
          testID="reader-start-cooking"
        >
          <Ionicons name="play" size={15} color={Colors.ivory} style={styles.playIcon} />
        </Pressable>
      </View>
      {/* The page number sits in the same place on every page: bottom center. */}
      <View pointerEvents="none" style={styles.folioBand}>
        <Text style={styles.folio} testID="reader-folio">
          {number}
        </Text>
      </View>
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  // The ribbon hangs near the spine, which is on the reading start side.
  ribbon: {
    start: 26,
  },
  table: {
    flex: 1,
    backgroundColor: Colors.night,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.sm,
    paddingTop: Typography.spacing.xs,
  },
  topButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: 'rgba(246, 240, 226, 0.12)',
  },
  bookTitle: {
    flex: 1,
    textAlign: 'center',
    color: 'rgba(246, 240, 226, 0.75)',
    fontFamily: Typography.serif,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaf: {
    backfaceVisibility: 'hidden',
  },
  shade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
  },
  coverPage: {
    width: '100%',
    height: '100%',
    aspectRatio: undefined,
  },
  paper: {
    flex: 1,
    backgroundColor: Colors.page,
    overflow: 'hidden',
  },
  paperLtr: {
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
  },
  paperRtl: {
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  gutter: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 18,
    flexDirection: 'row',
  },
  gutterLeft: {
    left: 0,
  },
  gutterRight: {
    right: 0,
    flexDirection: 'row-reverse',
  },
  gutterBand: {
    flex: 1,
    backgroundColor: '#000000',
  },
  pageScroll: {
    paddingHorizontal: '9%',
    paddingTop: Typography.spacing.lg,
    paddingBottom: Typography.spacing.lg,
  },
  plate: {
    alignSelf: 'center',
    width: '82%',
    aspectRatio: 4 / 3,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.champagne,
    marginBottom: Typography.spacing.md,
  },
  plateImage: {
    flex: 1,
  },
  recipeTitle: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 26,
    lineHeight: 32,
    color: Colors.ink,
    textAlign: 'center',
  },
  ornament: {
    alignSelf: 'center',
    width: 40,
    height: 1.5,
    backgroundColor: Colors.champagne,
    marginVertical: Typography.spacing.sm,
  },
  meta: {
    color: Colors.muted,
    textAlign: 'center',
  },
  sectionHeading: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: Colors.accent,
    marginTop: Typography.spacing.lg,
    marginBottom: Typography.spacing.xs,
  },
  ingredient: {
    color: Colors.ink,
    lineHeight: 24,
  },
  more: {
    color: Colors.muted,
    marginTop: 2,
  },
  step: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.sm,
  },
  stepNumber: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: Colors.champagne,
    minWidth: 16,
  },
  stepText: {
    flex: 1,
    color: Colors.ink,
    lineHeight: 24,
  },
  recipeSheet: {
    flex: 1,
  },
  recipeScroll: {
    // Room for the action circles above and the page number below.
    paddingTop: Typography.spacing.lg + 30,
    paddingBottom: 44,
  },
  pageActions: {
    position: 'absolute',
    top: 10,
    flexDirection: 'row',
    gap: 8,
  },
  // The outer corner, away from the spine.
  pageActionsLtr: {
    right: 12,
  },
  pageActionsRtl: {
    left: 12,
  },
  pageAction: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.champagne,
    backgroundColor: Colors.page,
  },
  pageActionCook: {
    backgroundColor: Colors.accentDeep,
    borderColor: Colors.accentDeep,
  },
  pageActionPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.94 }],
  },
  playIcon: {
    marginLeft: 2, // the triangle looks centered nudged toward its point (it points right in both languages)
  },
  folioBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.page,
  },
  folio: {
    fontFamily: Typography.serif,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.muted,
    textAlign: 'center',
  },
  endPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: '12%',
  },
  endTitle: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 24,
    lineHeight: 32,
    color: Colors.ink,
    textAlign: 'center',
  },
  endText: {
    color: Colors.muted,
    textAlign: 'center',
    marginTop: Typography.spacing.sm,
  },
  arrowDisabled: {
    opacity: 0.3,
  },
  arrow: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Typography.spacing.md,
    paddingBottom: Typography.spacing.sm,
  },
  footerText: {
    flex: 1,
    textAlign: 'center',
    color: 'rgba(246, 240, 226, 0.75)',
  },
}));


