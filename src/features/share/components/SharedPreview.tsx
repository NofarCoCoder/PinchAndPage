import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Typography, glass, themedStyles } from '@/theme';
import type { SharedRecipe, SharedView } from '../services/shareService';

/** A small photo, or a soft square when the recipe has none. */
function Thumb({ uri, size }: { uri: string | null; size: number }) {
  return uri ? (
    <Image source={{ uri }} style={[styles.thumb, { width: size, height: size }]} contentFit="cover" cachePolicy="memory-disk" />
  ) : (
    <View style={[styles.thumb, styles.thumbEmpty, { width: size, height: size }]} />
  );
}

function RecipeRow({ recipe }: { recipe: SharedRecipe }) {
  return (
    <View style={styles.row}>
      <Thumb uri={recipe.photoUrl} size={44} />
      <View style={styles.rowText}>
        <Text autoDirection variant="bodyMedium" style={styles.rowTitle} numberOfLines={1}>
          {recipe.title}
        </Text>
        {recipe.prepTime ? (
          <Text variant="caption" style={styles.muted}>
            {recipe.prepTime}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** What a shared link holds: a cookbook with its recipe list, or one recipe. */
export function SharedPreview({ shared }: { shared: SharedView }) {
  const { t } = useTranslation();
  const by = shared.sharedBy ? t('share.sharedBy', { name: shared.sharedBy }) : t('share.sharedWithYou');

  if (shared.kind === 'recipe') {
    const recipe = shared.recipe;
    return (
      <View style={styles.card} testID="shared-preview">
        <Text variant="caption" style={styles.muted}>
          {by}
        </Text>
        {recipe.photoUrl ? <Image source={{ uri: recipe.photoUrl }} style={styles.hero} contentFit="cover" /> : null}
        <Text autoDirection variant="h2" style={styles.title}>
          {recipe.title}
        </Text>
        {recipe.ingredients?.length ? (
          <>
            <Text variant="h3" style={styles.heading}>
              {t('share.ingredients')}
            </Text>
            {recipe.ingredients.slice(0, 12).map((line, index) => (
              <Text key={`${index}-${line}`} autoDirection variant="bodyMedium" style={styles.line}>
                • {line}
              </Text>
            ))}
          </>
        ) : null}
      </View>
    );
  }

  const book = shared.book;
  return (
    <View style={styles.card} testID="shared-preview">
      <Text variant="caption" style={styles.muted}>
        {by}
      </Text>
      <View style={styles.bookHead}>
        <Thumb uri={book.coverUrl} size={72} />
        <View style={styles.rowText}>
          <Text autoDirection variant="h2" style={styles.title}>
            {book.title}
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            {t('share.recipeCount', { count: book.recipeCount })}
          </Text>
        </View>
      </View>
      {book.description ? (
        <Text autoDirection variant="bodyMedium" style={styles.line}>
          {book.description}
        </Text>
      ) : null}
      <View style={styles.list}>
        {book.recipes.map((recipe, index) => (
          <RecipeRow key={`${index}-${recipe.title}`} recipe={recipe} />
        ))}
      </View>
      {book.recipeCount > book.recipes.length ? (
        <Text variant="caption" style={styles.muted}>
          {t('share.andMore', { count: book.recipeCount - book.recipes.length })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles((Colors, Shadows) => ({
  card: {
    gap: Typography.spacing.sm,
    padding: Typography.spacing.lg,
    borderRadius: Typography.radius.lg,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    ...glass(Colors),
    boxShadow: Shadows.soft,
  },
  hero: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Typography.radius.md,
  },
  title: {
    color: Colors.ink,
  },
  heading: {
    color: Colors.ink,
    marginTop: Typography.spacing.sm,
  },
  line: {
    color: Colors.ink,
  },
  muted: {
    color: Colors.muted,
  },
  bookHead: {
    flexDirection: 'row',
    gap: Typography.spacing.md,
    alignItems: 'center',
  },
  list: {
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: Colors.ink,
    fontWeight: '500',
  },
  thumb: {
    borderRadius: 10,
    backgroundColor: Colors.surface,
  },
  thumbEmpty: {
    backgroundColor: Colors.accentSoft,
  },
}));
