import { useMemo } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import { displayRecipeTime } from '@/lib/time';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors } from '@/theme';
import { useBooks } from '@/features/books';
import { TagList, useFavoriteRecipes } from '@/features/recipes';
import { OfflineBanner } from '@/features/cooking';
import { useTranslation } from 'react-i18next';

import { styles } from '@/styles/screens/(tabs)/favorites.styles';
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
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']} testID="favorites-screen">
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
