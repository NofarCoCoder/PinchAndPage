import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { displayRecipeTime } from '@/lib/time';
import type { Recipe } from '@/shared/types';

import { styles } from './ContentsPage.styles';
export interface ContentsPageProps {
  /** Recipes in book order (see bookOrder); entry i is on page i + 1. */
  recipes: Recipe[];
  onOpen: (recipe: Recipe, page: number) => void;
  style?: StyleProp<ViewStyle>;
  /** The page a recipe is on, when showing only some recipes (search). Defaults to its position + 1. */
  pageOf?: (recipe: Recipe) => number;
  /** Drawn on a page of the book reader (no sheet of its own). */
  bare?: boolean;
  testID?: string;
}

/**
 * A cookbook's table of contents: each recipe in serif, a dotted leader and the
 * page it's on in the book reader.
 */
export function ContentsPage({ recipes, onOpen, pageOf, style, bare, testID }: ContentsPageProps) {
  const { t } = useTranslation();
  return (
    <View style={[bare ? null : styles.sheet, style]} testID={testID}>
      <Text style={styles.heading} accessibilityRole="header">
        {t('book.contentsTitle')}
      </Text>
      <View style={styles.doubleRule}>
        <View style={styles.rule} />
        <View style={[styles.rule, styles.ruleThin]} />
      </View>
      {recipes.map((recipe, index) => {
        const time = displayRecipeTime(recipe.prepTime, t);
        const page = pageOf ? pageOf(recipe) : index + 1;
        return (
          <Pressable
            key={recipe.id}
            onPress={() => onOpen(recipe, page)}
            style={({ pressed }) => [styles.entry, pressed && styles.entryPressed]}
            accessibilityRole="button"
            accessibilityLabel={`${recipe.title}, ${t('book.pageLabel', { page })}`}
            testID={`contents-entry-${index}`}
          >
            <View style={styles.entryLine}>
              <Text autoDirection style={styles.entryTitle} numberOfLines={2}>
                {recipe.title}
              </Text>
              {/* Dotted leader to the page number; clipped to whatever space is left. */}
              <Text style={styles.leader} numberOfLines={1} ellipsizeMode="clip" importantForAccessibility="no">
                {' . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .'}
              </Text>
              <Text style={styles.pageNumber}>{page}</Text>
            </View>
            {time ? (
              <Text variant="caption" style={styles.entryMeta}>
                {time}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
