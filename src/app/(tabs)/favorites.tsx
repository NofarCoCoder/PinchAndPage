import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors, Typography } from '@/theme';
import { useBooks } from '@/features/books';
import { useFavoriteRecipes } from '@/features/recipes';
import { OfflineBanner } from '@/features/cooking';

export default function FavoritesScreen() {
  const router = useRouter();
  const { recipes, isLoading } = useFavoriteRecipes();
  const { books } = useBooks();

  const bookTitles = useMemo(
    () => new Map(books.map((book) => [book.id, book.title])),
    [books]
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message="Offline — showing your saved favorites." />
        <View style={styles.header}>
          <Text variant="caption" style={styles.kicker}>BOOKMARKS</Text>
          <Text variant="h1" style={styles.title}>Favorites</Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            Recipes you reach for again and again.
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.loadingText}>Gathering favorites...</Text>
          </View>
        ) : recipes.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text variant="h3" style={styles.emptyTitle}>No Favorites Yet</Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              Tap the star on any recipe to keep it within easy reach.
            </Text>
            <Button
              label="Browse the Library"
              variant="outline"
              onPress={() => router.push('/' as any)}
            />
          </Card>
        ) : (
          <View style={styles.list}>
            {recipes.map((recipe) => (
              <Pressable
                key={recipe.id}
                onPress={() => router.push(`/recipes/${recipe.id}` as any)}
                style={({ pressed }) => [styles.cardPressable, pressed && styles.cardPressed]}
                accessibilityRole="button"
                accessibilityLabel={`Open favorite recipe ${recipe.title}`}
              >
                <Card style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text variant="h3" style={styles.cardTitle}>
                      {recipe.title}
                    </Text>
                    <Text style={styles.star}>★</Text>
                  </View>
                  <View style={styles.cardMetaRow}>
                    <Text variant="caption" style={styles.bookLabel}>
                      {bookTitles.get(recipe.bookId) ?? 'Cookbook'}
                    </Text>
                    {recipe.prepTime ? (
                      <View style={styles.badge}>
                        <Text variant="caption" style={styles.badgeText}>
                          {recipe.prepTime}
                        </Text>
                      </View>
                    ) : null}
                    {recipe.difficulty ? (
                      <View style={styles.badge}>
                        <Text variant="caption" style={styles.badgeText}>
                          {recipe.difficulty}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.xl,
  },
  kicker: {
    color: Colors.accent,
    letterSpacing: 2,
    fontWeight: '700',
    marginBottom: Typography.spacing.xs,
  },
  title: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  subtitle: {
    color: Colors.muted,
    textAlign: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
    gap: Typography.spacing.sm,
  },
  loadingText: {
    color: Colors.muted,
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
  list: {
    gap: Typography.spacing.md,
  },
  cardPressable: {
    borderRadius: 12,
  },
  cardPressed: {
    opacity: 0.85,
  },
  card: {
    padding: Typography.spacing.md,
    minHeight: 80,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Typography.spacing.sm,
  },
  cardTitle: {
    color: Colors.ink,
    flex: 1,
  },
  star: {
    color: '#EAB308',
    fontSize: 22,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.xs,
  },
  bookLabel: {
    color: Colors.muted,
    flexShrink: 1,
  },
  badge: {
    backgroundColor: '#F5F5F4',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    color: Colors.ink,
    fontWeight: '600',
  },
});
