import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { displayRecipeTime } from '@/lib/time';
import { Typography, themedStyles } from '@/theme';
import type { Recipe } from '@/shared/types';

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

const styles = themedStyles((Colors) => ({
  sheet: {
    backgroundColor: Colors.page,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: Colors.pageEdge,
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
    // A second sheet peeking out underneath, like a page on a stack of pages.
    boxShadow: `3px 3px 0px ${Colors.page}, 3px 3px 0px 1px ${Colors.pageEdge}, 0px 6px 18px rgba(23, 26, 38, 0.08)`,
  },
  heading: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 26,
    lineHeight: 34,
    color: Colors.ink,
    textAlign: 'center',
  },
  doubleRule: {
    alignSelf: 'center',
    width: 72,
    gap: 3,
    marginTop: Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
  },
  rule: {
    height: 1.5,
    backgroundColor: Colors.champagne,
  },
  ruleThin: {
    height: StyleSheet.hairlineWidth,
  },
  entry: {
    paddingVertical: 10,
    borderRadius: 4,
  },
  entryPressed: {
    backgroundColor: Colors.pageEdge,
  },
  entryLine: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  entryTitle: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: Colors.ink,
    flexShrink: 1,
    maxWidth: '82%',
  },
  leader: {
    flex: 1,
    minWidth: 16,
    color: Colors.muted,
    fontSize: 14,
    lineHeight: 22,
    overflow: 'hidden',
  },
  pageNumber: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    color: Colors.ink,
    minWidth: 22,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  entryMeta: {
    color: Colors.muted,
    marginTop: 1,
  },
}));
