import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Card } from '@/components/ui/Card';
import { Colors, Typography } from '@/theme';
import { useBooks } from '@/features/books';
import { OfflineBanner } from '@/features/cooking';
import { MIN_SEARCH_LENGTH, matchingIngredient, useRecipeSearch } from '@/features/search';

export default function SearchScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
  const { query, recipes, fromDevice, isSearching, isTooShort } = useRecipeSearch(text);
  const { books } = useBooks();
  const bookTitles = useMemo(() => new Map(books.map((book) => [book.id, book.title])), [books]);
  const hasQuery = query.length >= MIN_SEARCH_LENGTH;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <OfflineBanner message="Offline — searching recipes saved on this device." />
        <View style={styles.header}>
          <Text variant="caption" style={styles.kicker}>INDEX</Text>
          <Text variant="h1" style={styles.title}>Search</Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            Find a recipe by its name or by an ingredient.
          </Text>
        </View>

        <TextField
          label="Search recipes"
          placeholder="e.g. lemon, lasagna, cardamom"
          value={text}
          onChangeText={setText}
          autoCapitalize="none"
          autoCorrect={false}
          testID="search-input"
        />

        {isTooShort ? (
          <Text variant="bodySmall" style={styles.muted}>
            Type at least {MIN_SEARCH_LENGTH} letters.
          </Text>
        ) : null}

        {isSearching ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.muted}>Searching…</Text>
          </View>
        ) : hasQuery ? (
          <View accessibilityLiveRegion="polite">
            <Text variant="bodySmall" style={styles.count} testID="search-count">
              {recipes.length === 0
                ? `No recipes match “${query}”.`
                : `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}${fromDevice ? ' saved on this device' : ''}`}
            </Text>
            <View style={styles.list} testID="search-results">
              {recipes.map((recipe) => {
                const ingredient = matchingIngredient(recipe, query);
                return (
                  <Pressable
                    key={recipe.id}
                    onPress={() => router.push(`/recipes/${recipe.id}` as any)}
                    style={({ pressed }) => pressed && styles.pressed}
                    accessibilityRole="button"
                    accessibilityLabel={`Open recipe ${recipe.title}`}
                    testID={`search-result-${recipe.id}`}
                  >
                    <Card style={styles.card}>
                      <Text variant="h3" style={styles.cardTitle}>{recipe.title}</Text>
                      <Text variant="caption" style={styles.bookLabel}>
                        {bookTitles.get(recipe.bookId) ?? 'Cookbook'}
                        {recipe.prepTime ? ` · ${recipe.prepTime}` : ''}
                      </Text>
                      {ingredient ? (
                        <Text variant="bodySmall" style={styles.match} numberOfLines={1}>
                          Uses: {ingredient}
                        </Text>
                      ) : null}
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

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.paper },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  header: { alignItems: 'center', marginBottom: Typography.spacing.xl },
  kicker: { color: Colors.accent, letterSpacing: 2, fontWeight: '700', marginBottom: Typography.spacing.xs },
  title: { color: Colors.ink, marginBottom: Typography.spacing.xs },
  subtitle: { color: Colors.muted, textAlign: 'center' },
  muted: { color: Colors.muted },
  loading: { flexDirection: 'row', alignItems: 'center', gap: Typography.spacing.sm, paddingVertical: Typography.spacing.md },
  count: { color: Colors.muted, marginBottom: Typography.spacing.sm },
  list: { gap: Typography.spacing.md },
  pressed: { opacity: 0.85 },
  card: { padding: Typography.spacing.md },
  cardTitle: { color: Colors.ink, marginBottom: 4 },
  bookLabel: { color: Colors.accent, fontWeight: '600' },
  match: { color: Colors.muted, marginTop: 4 },
});
