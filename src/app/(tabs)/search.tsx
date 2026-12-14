import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { displayRecipeTime } from '@/lib/time';
import { TextField } from '@/components/ui/TextField';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Colors, Typography, themedStyles } from '@/theme';
import { useBooks } from '@/features/books';
import { OfflineBanner } from '@/features/cooking';
import { BUILTIN_TAGS, TagList, tagLabel } from '@/features/recipes';
import { MIN_SEARCH_LENGTH, matchingIngredient, useRecipeSearch } from '@/features/search';

/** Tag filters shown before "More filters" is tapped. */
const FEATURED_FILTERS = ['gluten-free', 'dairy-free', 'vegan', 'no-oven', 'no-mixer', 'ready-10', 'ready-30', 'parve'];

export default function SearchScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  // The library can open this tab with a search already typed (?q=…).
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [text, setText] = useState(q ?? '');
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    if (q) setText(q);
  }
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showAllFilters, setShowAllFilters] = useState(false);
  const { query, recipes, fromDevice, hasText, isSearching, isTooShort } = useRecipeSearch(text, selectedTags);
  const { books } = useBooks();
  const bookTitles = useMemo(() => new Map(books.map((book) => [book.id, book.title])), [books]);
  const active = hasText || selectedTags.length > 0;

  const filterTags = showAllFilters
    ? BUILTIN_TAGS
    : BUILTIN_TAGS.filter((tag) => FEATURED_FILTERS.includes(tag) || selectedTags.includes(tag));

  const toggleTag = (tag: string) =>
    setSelectedTags((previous) =>
      previous.includes(tag) ? previous.filter((item) => item !== tag) : [...previous, tag]
    );

  const countText =
    recipes.length === 0
      ? hasText
        ? t('search.noMatchesFor', { query })
        : t('search.noMatches')
      : fromDevice
        ? t('search.countOnDevice', { count: recipes.length })
        : t('search.count', { count: recipes.length });

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <OfflineBanner message={t('search.offline')} />
        <View style={styles.header}>
          <Text variant="h1" style={styles.title}>{t('search.title')}</Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            {t('search.subtitle')}
          </Text>
        </View>

        <TextField
          label={t('search.label')}
          placeholder={t('search.placeholder')}
          value={text}
          onChangeText={setText}
          autoCapitalize="none"
          autoCorrect={false}
          testID="search-input"
        />

        <View style={styles.filters} testID="search-filters">
          <Text variant="bodySmall" style={styles.filterLabel}>
            {t('search.filterLabel')}
          </Text>
          <View style={styles.filterRow}>
            {filterTags.map((tag) => (
              <Chip
                key={tag}
                label={tagLabel(t, tag)}
                selected={selectedTags.includes(tag)}
                onPress={() => toggleTag(tag)}
                testID={`search-filter-${tag}`}
              />
            ))}
            <Chip
              label={showAllFilters ? t('search.fewerFilters') : t('search.moreFilters')}
              variant="tag"
              onPress={() => setShowAllFilters((value) => !value)}
              testID="search-more-filters"
            />
          </View>
        </View>

        {isTooShort && selectedTags.length === 0 ? (
          <Text variant="bodySmall" style={styles.muted}>
            {t('search.tooShort', { count: MIN_SEARCH_LENGTH })}
          </Text>
        ) : null}

        {isSearching ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.muted}>{t('search.searching')}</Text>
          </View>
        ) : active ? (
          <View accessibilityLiveRegion="polite">
            <Text variant="bodySmall" style={styles.count} testID="search-count">
              {countText}
            </Text>
            <View style={styles.list} testID="search-results">
              {recipes.map((recipe) => {
                const ingredient = hasText ? matchingIngredient(recipe, query) : undefined;
                return (
                  <Pressable
                    key={recipe.id}
                    onPress={() => router.push(`/recipes/${recipe.id}` as any)}
                    style={({ pressed }) => pressed && styles.pressed}
                    accessibilityRole="button"
                    accessibilityLabel={t('search.openRecipe', { title: recipe.title })}
                    testID={`search-result-${recipe.id}`}
                  >
                    <Card style={styles.card}>
                      <Text variant="h3" style={styles.cardTitle}>{recipe.title}</Text>
                      <Text variant="caption" style={styles.bookLabel}>
                        {bookTitles.get(recipe.bookId) ?? t('common.cookbook')}
                        {recipe.prepTime ? `, ${displayRecipeTime(recipe.prepTime, t)}` : ''}
                      </Text>
                      {ingredient ? (
                        <Text variant="bodySmall" style={styles.match} numberOfLines={1}>
                          {t('search.uses', { ingredient })}
                        </Text>
                      ) : null}
                      <TagList tags={recipe.tags ?? []} limit={4} style={styles.tags} />
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1 },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  header: { alignItems: 'center', marginBottom: Typography.spacing.xl },
  title: { color: Colors.ink, marginBottom: Typography.spacing.xs },
  subtitle: { color: Colors.muted, textAlign: 'center' },
  filters: { marginBottom: Typography.spacing.md },
  filterLabel: { color: Colors.ink, fontWeight: '500', marginBottom: Typography.spacing.xs },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Typography.spacing.xs, alignItems: 'center' },
  muted: { color: Colors.muted },
  loading: { flexDirection: 'row', alignItems: 'center', gap: Typography.spacing.sm, paddingVertical: Typography.spacing.md },
  count: { color: Colors.muted, marginBottom: Typography.spacing.sm },
  list: { gap: Typography.spacing.md },
  pressed: { opacity: 0.85 },
  card: { padding: Typography.spacing.md },
  cardTitle: { color: Colors.ink, marginBottom: 4 },
  bookLabel: { color: Colors.accent, fontWeight: '600' },
  match: { color: Colors.muted, marginTop: 4 },
  tags: { marginTop: Typography.spacing.sm },
}));
