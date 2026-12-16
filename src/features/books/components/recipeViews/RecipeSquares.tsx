import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import { MediaImage } from '@/features/media';
import { tapFeedback } from '@/lib/haptics';
import { Colors, Typography } from '@/theme';
import type { Recipe } from '@/shared/types';
import { COVER_SWATCHES } from '../../utils/cover';
import { dishPhoto, tileLook } from '../../utils/recipePages';

import { styles } from './RecipeSquares.styles';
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
