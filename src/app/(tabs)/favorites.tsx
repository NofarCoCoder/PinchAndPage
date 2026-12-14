import React, { useMemo } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import { displayRecipeTime } from '@/lib/time';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors, Typography, themedStyles } from '@/theme';
import { useBooks } from '@/features/books';
import { TagList, useFavoriteRecipes } from '@/features/recipes';
import { OfflineBanner } from '@/features/cooking';
import { useTranslation } from 'react-i18next';

export default function FavoritesScreen() {
  const router = useRouter();
  const { recipes, isLoading } = useFavoriteRecipes();
  const { books } = useBooks();
  const { t } = useTranslation();

  const bookTitles = useMemo(
    () => new Map(books.map((book) => [book.id, book.title])),
    [books]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message={t('favorites.offline')} />
        <View style={styles.header}>
          <Text variant="h1" style={styles.title}>{t('favorites.title')}</Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            {t('favorites.subtitle')}
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.loadingText}>{t('favorites.loading')}</Text>
          </View>
        ) : recipes.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text variant="h3" style={styles.emptyTitle}>{t('favorites.emptyTitle')}</Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              {t('favorites.emptyText')}
            </Text>
            <Button
              label={t('favorites.browse')}
              variant="outline"
              onPress={() => router.push('/' as any)}
            />
          </Card>
        ) : (
          <View style={styles.list}>
            {recipes.map((recipe) => (
              <PressableScale
                key={recipe.id}
                onPress={() => router.push(`/recipes/${recipe.id}` as any)}
                style={styles.cardPressable}
                accessibilityRole="button"
                accessibilityLabel={t('favorites.open', { title: recipe.title })}
              >
                <Card style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text variant="h3" style={styles.cardTitle}>
                      {recipe.title}
                    </Text>
                    <Ionicons name="heart" size={22} color={Colors.accent} />
                  </View>
                  <View style={styles.cardMetaRow}>
                    <Text variant="caption" style={styles.bookLabel}>
                      {bookTitles.get(recipe.bookId) ?? t('common.cookbook')}
                    </Text>
                    {recipe.prepTime ? (
                      <View style={styles.badge}>
                        <Text variant="caption" style={styles.badgeText}>
                          {displayRecipeTime(recipe.prepTime, t)}
                        </Text>
                      </View>
                    ) : null}
                    {recipe.difficulty ? (
                      <View style={styles.badge}>
                        <Text variant="caption" style={styles.badgeText}>
                          {t(`difficulty.${recipe.difficulty}`)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <TagList tags={recipe.tags ?? []} limit={4} style={styles.tags} />
                </Card>
              </PressableScale>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  tags: {
    marginTop: Typography.spacing.sm,
  },
  safeArea: {
    flex: 1,
    // The tabs' shared wash shows through.
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.xl,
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
    color: Colors.star,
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
    backgroundColor: Colors.buttonSecondary,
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
}));
