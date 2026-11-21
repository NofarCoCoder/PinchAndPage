import React, { useCallback, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors, Typography } from '@/theme';
import { confirmAction, showMessage } from '@/lib/dialogs';
import { useBook, useBooks, BookFormModal, type BookFormValues } from '@/features/books';
import { useRecipes } from '@/features/recipes';
import { MediaImage } from '@/features/media';
import { OfflineBanner } from '@/features/cooking';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const { book, isLoading: isBookLoading, error: bookError } = useBook(id);
  const { updateBook, deleteBook } = useBooks();
  const {
    recipes,
    isLoading: isRecipesLoading,
    toggleFavorite,
  } = useRecipes(id);

  const [isEditBookVisible, setIsEditBookVisible] = useState(false);

  const handleUpdateBook = useCallback(
    async (values: BookFormValues) => {
      if (!id) return { error: new Error('Missing cookbook id.') };
      const result = await updateBook(id, {
        title: values.title,
        description: values.description ?? '',
        coverImageUrl: values.coverImageUrl ?? '',
      });
      return { error: result.error };
    },
    [id, updateBook]
  );


  const handleDeleteBook = async () => {
    if (!id) return;
    const confirmed = await confirmAction({
      title: 'Delete Cookbook',
      message: `Delete "${book?.title}" and every recipe inside it? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;

    const result = await deleteBook(id);
    if (result.error) {
      showMessage('Could not delete cookbook', result.error.message || 'Please try again.');
    } else {
      router.replace('/' as any);
    }
  };

  if (isBookLoading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text variant="bodySmall" style={styles.loadingText}>Opening archive volume...</Text>
      </SafeAreaView>
    );
  }

  if (!book) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text variant="h2" style={styles.errorTitle}>Volume Not Found</Text>
        <Text variant="bodyMedium" style={styles.errorSubtitle}>
          {bookError?.message || 'The requested cookbook could not be located in your collection.'}
        </Text>
        <Button label="Return to Desk" variant="primary" onPress={() => router.replace('/' as any)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message="Offline — showing your saved copy. Changes need a connection." />
        <View style={styles.navBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Back to library shelves"
          >
            <Text variant="bodyMedium" style={styles.backButtonText}>← Shelves</Text>
          </Pressable>
          <View style={styles.navActions}>
            <Pressable
              onPress={() => setIsEditBookVisible(true)}
              style={styles.editVolumeButton}
              accessibilityRole="button"
              accessibilityLabel="Edit cookbook details"
            >
              <Text variant="caption" style={styles.editVolumeText}>Edit</Text>
            </Pressable>
            <Pressable
              onPress={handleDeleteBook}
              style={styles.deleteVolumeButton}
              accessibilityRole="button"
              accessibilityLabel="Delete cookbook"
            >
              <Text variant="caption" style={styles.deleteVolumeText}>Delete Volume</Text>
            </Pressable>
          </View>
        </View>

        <Card style={styles.volumeCard}>
          {book.coverImageUrl ? (
            <MediaImage
              url={book.coverImageUrl}
              style={styles.volumeCover}
              contentFit="cover"
              accessibilityLabel={`Cover of ${book.title}`}
            />
          ) : (
            <View style={styles.volumeSpineDecoration} />
          )}
          <View style={styles.volumeDetails}>
            <Text variant="caption" style={styles.volumeKicker}>ARCHIVAL VOLUME</Text>
            <Text variant="h1" style={styles.volumeTitle}>{book.title}</Text>
            {book.description ? (
              <Text variant="bodyMedium" style={styles.volumeDescription}>
                {book.description}
              </Text>
            ) : null}
            <Text variant="caption" style={styles.volumeMeta}>
              Archived on {new Date(book.createdAt).toLocaleDateString()} • {recipes.length} recipes
            </Text>
          </View>
        </Card>

        <View style={styles.recipesSectionHeader}>
          <View>
            <Text variant="h2" style={styles.recipesSectionTitle}>Index of Recipes</Text>
            <Text variant="bodySmall" style={styles.recipesSectionSubtitle}>
              Cataloged pages in this volume
            </Text>
          </View>
          <Button
            label="+ Add Recipe"
            variant="primary"
            onPress={() => router.push({ pathname: '/import', params: { bookId: id } })}
            style={styles.addRecipeButton}
            testID="book-add-recipe"
          />
        </View>

        {isRecipesLoading ? (
          <View style={styles.recipesLoading}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.loadingText}>Reading recipe index...</Text>
          </View>
        ) : recipes.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text variant="h3" style={styles.emptyTitle}>No Recipes Preserved</Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              This volume has blank pages. Add your first recipe to begin preserving ingredients and steps.
            </Text>
            <Button
              label="Inscribe First Recipe"
              variant="outline"
              onPress={() => router.push({ pathname: '/import', params: { bookId: id } })}
            />
          </Card>
        ) : (
          <View style={styles.recipesList}>
            {recipes.map((recipe) => (
              <Pressable
                key={recipe.id}
                onPress={() => router.push(`/recipes/${recipe.id}` as any)}
                style={({ pressed }) => [styles.recipeCardPressable, pressed && styles.cardPressed]}
              >
                <Card style={styles.recipeCard}>
                  <View style={styles.recipeHeader}>
                    <Text variant="h3" style={styles.recipeTitle}>{recipe.title}</Text>
                    <Pressable
                      onPress={(event) => {
                        event.stopPropagation();
                        toggleFavorite(recipe.id, recipe.isFavorite);
                      }}
                      style={styles.starButton}
                      accessibilityRole="button"
                      accessibilityLabel={recipe.isFavorite ? 'Unfavorite recipe' : 'Favorite recipe'}
                    >
                      <Text style={[styles.starText, recipe.isFavorite && styles.starActive]}>
                        {recipe.isFavorite ? '★' : '☆'}
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.recipeTagsRow}>
                    {recipe.difficulty ? (
                      <View style={styles.tagBadge}>
                        <Text variant="caption" style={styles.tagText}>{recipe.difficulty}</Text>
                      </View>
                    ) : null}
                    {recipe.prepTime ? (
                      <View style={styles.tagBadge}>
                        <Text variant="caption" style={styles.tagText}>{recipe.prepTime}</Text>
                      </View>
                    ) : null}
                    <Text variant="caption" style={styles.recipeIngredientsCount}>
                      {recipe.ingredients.length} ingredients
                    </Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <BookFormModal
        visible={isEditBookVisible}
        mode="edit"
        initialBook={book}
        onClose={() => setIsEditBookVisible(false)}
        onSubmit={handleUpdateBook}
      />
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
    paddingVertical: Typography.spacing.lg,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.paper,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Typography.spacing.lg,
  },
  loadingText: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
  },
  errorTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  errorSubtitle: {
    color: Colors.muted,
    textAlign: 'center',
    marginBottom: Typography.spacing.lg,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  backButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingRight: Typography.spacing.sm,
  },
  backButtonText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
  },
  editVolumeButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  editVolumeText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  deleteVolumeButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  deleteVolumeText: {
    color: Colors.muted,
  },
  volumeCard: {
    flexDirection: 'row',
    marginBottom: Typography.spacing.xl,
    padding: Typography.spacing.lg,
  },
  volumeSpineDecoration: {
    width: 8,
    backgroundColor: Colors.accent,
    borderRadius: 4,
    marginRight: Typography.spacing.md,
  },
  volumeCover: {
    width: 76,
    height: 100,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: Typography.spacing.md,
    backgroundColor: Colors.surface,
  },
  volumeDetails: {
    flex: 1,
  },
  volumeKicker: {
    color: Colors.accent,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  volumeTitle: {
    color: Colors.ink,
    marginVertical: Typography.spacing.xs,
  },
  volumeDescription: {
    color: Colors.muted,
    marginBottom: Typography.spacing.sm,
  },
  volumeMeta: {
    color: Colors.muted,
  },
  recipesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  recipesSectionTitle: {
    color: Colors.ink,
  },
  recipesSectionSubtitle: {
    color: Colors.muted,
  },
  addRecipeButton: {
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.md,
  },
  recipesLoading: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
  },
  recipesList: {
    gap: Typography.spacing.md,
    marginBottom: Typography.spacing.xl,
  },
  recipeCardPressable: {
    borderRadius: 12,
  },
  cardPressed: {
    opacity: 0.85,
  },
  recipeCard: {
    padding: Typography.spacing.md,
    minHeight: 80,
  },
  recipeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Typography.spacing.xs,
  },
  recipeTitle: {
    flex: 1,
    color: Colors.ink,
    marginRight: Typography.spacing.sm,
  },
  starButton: {
    padding: Typography.spacing.xs,
    minWidth: 32,
    alignItems: 'center',
  },
  starText: {
    fontSize: 22,
    color: Colors.border,
  },
  starActive: {
    color: '#EAB308',
  },
  recipeTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.xs,
  },
  tagBadge: {
    backgroundColor: '#F5F5F4',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  recipeIngredientsCount: {
    color: Colors.muted,
    marginLeft: 'auto',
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
});
