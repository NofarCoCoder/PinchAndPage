import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import { MediaImage } from '@/features/media';
import { tapFeedback } from '@/lib/haptics';
import { Colors, Fonts, Typography, themedStyles, glass } from '@/theme';
import type { Recipe } from '@/shared/types';
import { COVER_SWATCHES } from '../../utils/cover';
import { dishPhoto, tileLook } from '../../utils/recipePages';

export interface RecipeSquaresProps {
  recipes: Recipe[];
  onOpen: (recipe: Recipe) => void;
  /** Save a square's color; null goes back to the photo (or a color picked for you). */
  onColor: (recipe: Recipe, color: string | null) => void;
  /** Width available for the grid. */
  width: number;
}

/**
 * Recipes as small squares: the dish photo, or a color the person chose, with
 * the name on it. Press and hold a square to color it.
 */
export function RecipeSquares({ recipes, onOpen, onColor, width }: RecipeSquaresProps) {
  const { t } = useTranslation();
  const [coloring, setColoring] = useState<Recipe | null>(null);
  const columns = width >= 600 ? 4 : width >= 340 ? 3 : 2;
  const gap = Typography.spacing.sm;
  const size = Math.floor((width - gap * (columns - 1)) / columns);

  return (
    <>
      <View style={[styles.grid, { gap }]} testID="recipe-squares">
        {recipes.map((recipe) => {
          const look = tileLook(recipe);
          const light = look.ink === 'light' || !!look.photo;
          return (
            <PressableScale
              key={recipe.id}
              onPress={() => onOpen(recipe)}
              onLongPress={() => {
                tapFeedback();
                setColoring(recipe);
              }}
              delayLongPress={350}
              scale={0.95}
              accessibilityRole="button"
              accessibilityLabel={recipe.title}
              accessibilityHint={t('book.squaresHint')}
              style={[styles.square, { width: size, height: size, backgroundColor: look.color }]}
              testID={`recipe-square-${recipe.id}`}
            >
              {look.photo ? (
                <>
                  <MediaImage url={look.photo} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={styles.scrim} pointerEvents="none">
                    <View style={[styles.scrimBand, { opacity: 0.2 }]} />
                    <View style={[styles.scrimBand, { opacity: 0.55 }]} />
                  </View>
                </>
              ) : (
                <View style={[styles.inset, { borderColor: light ? 'rgba(246, 240, 226, 0.35)' : 'rgba(23, 26, 38, 0.2)' }]} />
              )}
              <View style={[styles.label, look.photo ? styles.labelBottom : styles.labelCenter]}>
                <Text
                  style={[
                    styles.title,
                    { fontSize: size < 110 ? 13 : 15, lineHeight: size < 110 ? 17 : 20 },
                    { color: light ? Colors.ivory : Colors.ink },
                  ]}
                  numberOfLines={3}
                >
                  {recipe.title}
                </Text>
              </View>
              {recipe.isFavorite ? (
                <View style={styles.heart}>
                  <Ionicons name="heart" size={12} color={Colors.ivory} />
                </View>
              ) : null}
            </PressableScale>
          );
        })}
      </View>

      <TileColorSheet
        recipe={coloring}
        onClose={() => setColoring(null)}
        onPick={(color) => {
          if (coloring) onColor(coloring, color);
          setColoring(null);
        }}
      />
    </>
  );
}

function TileColorSheet({
  recipe,
  onClose,
  onPick,
}: {
  recipe: Recipe | null;
  onClose: () => void;
  onPick: (color: string | null) => void;
}) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const hasPhoto = recipe ? !!dishPhoto(recipe) : false;
  return (
    <Modal visible={recipe !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('ingredient.close')} />
      {recipe ? (
        <Animated.View
          entering={SlideInDown.springify().duration(300).dampingRatio(0.8).reduceMotion(ReduceMotion.System)}
          style={[styles.sheet, { maxWidth: Math.min(width, 520) }]}
          testID="tile-color-sheet"
        >
          <View style={styles.grabber} />
          <Text variant="h3" style={styles.sheetTitle} numberOfLines={2}>
            {t('book.tileColorTitle', { title: recipe.title })}
          </Text>
          <View style={styles.swatches}>
            {COVER_SWATCHES.map((swatch, index) => {
              const selected = recipe.tileColor?.toLowerCase() === swatch.toLowerCase();
              return (
                <Pressable
                  key={swatch}
                  onPress={() => onPick(swatch)}
                  style={[styles.swatchRing, selected && styles.swatchRingSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }} aria-checked={selected}
                  accessibilityLabel={t('book.tileColorOption', { number: index + 1 })}
                  testID={`tile-color-${index}`}
                >
                  <View style={[styles.swatch, { backgroundColor: swatch }]} />
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => onPick(null)}
            style={({ pressed }) => [styles.resetRow, pressed && styles.resetPressed]}
            accessibilityRole="button"
            testID="tile-color-reset"
          >
            <Ionicons name={hasPhoto ? 'image-outline' : 'color-wand-outline'} size={20} color={Colors.accent} />
            <Text variant="bodyMedium" style={styles.resetText}>
              {hasPhoto ? t('book.tileUsePhoto') : t('book.tileAutoColor')}
            </Text>
            {!recipe.tileColor ? <Ionicons name="checkmark" size={20} color={Colors.accent} /> : null}
          </Pressable>
        </Animated.View>
      ) : null}
    </Modal>
  );
}

const styles = themedStyles((Colors, Shadows) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  square: {
    borderRadius: 6,
    overflow: 'hidden',
    boxShadow: Shadows.soft,
  },
  inset: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    bottom: 6,
    borderWidth: 1,
    borderRadius: 3,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '60%',
  },
  scrimBand: {
    flex: 1,
    backgroundColor: '#000000',
  },
  label: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 12,
  },
  labelCenter: {
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  labelBottom: {
    bottom: 10,
  },
  title: {
    fontFamily: Fonts.serif,
    fontWeight: '500',
    textAlign: 'center',
  },
  heart: {
    position: 'absolute',
    top: 6,
    end: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(23, 26, 38, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.4)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignSelf: 'center',
    marginHorizontal: 'auto',
    backgroundColor: Colors.paper,
    borderTopLeftRadius: Typography.radius.lg,
    borderTopRightRadius: Typography.radius.lg,
    padding: Typography.spacing.lg,
    paddingTop: Typography.spacing.sm,
    paddingBottom: Typography.spacing.xl,
    boxShadow: Shadows.book,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    marginBottom: Typography.spacing.md,
  },
  sheetTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.md,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  swatchRing: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchRingSelected: {
    borderColor: Colors.accent,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(23, 26, 38, 0.2)',
  },
  resetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 48,
    marginTop: Typography.spacing.md,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
  },
  resetPressed: {
    backgroundColor: Colors.accentSoft,
  },
  resetText: {
    flex: 1,
    color: Colors.accent,
    fontWeight: '600',
  },
}));
