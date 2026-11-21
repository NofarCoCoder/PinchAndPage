import React, { useState } from 'react';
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
import { MediaGallery } from '@/features/media';
import { OfflineBanner } from '@/features/cooking';
import { useRecipe, useRecipes, RecipeFormModal, type RecipeFormValues } from '@/features/recipes';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const { recipe, isLoading, error } = useRecipe(id);
  const { updateRecipe, deleteRecipe, toggleFavorite } = useRecipes(recipe?.bookId);
  const [checkedState, setCheckedState] = useState<{
    id?: string;
    checked: Record<number, boolean>;
  }>({ checked: {} });
  const checkedIngredients = checkedState.id === id ? checkedState.checked : {};
  const [isEditVisible, setIsEditVisible] = useState(false);

  const handleToggleFavorite = () => {
    if (!recipe) return;
    toggleFavorite(recipe.id, recipe.isFavorite);
  };

  const handleToggleIngredient = (index: number) => {
    setCheckedState((prev) => {
      const base = prev.id === id ? prev.checked : {};
      return { id, checked: { ...base, [index]: !base[index] } };
    });
  };

  const handleUpdateRecipe = async (values: RecipeFormValues) => {
    if (!recipe) return { error: new Error('Recipe has not loaded yet.') };
    const result = await updateRecipe(recipe.id, {
      title: values.title,
      ingredients: values.ingredients,
      instructions: values.instructions,
      prepTime: values.prepTime ?? '',
      difficulty: values.difficulty ?? null,
      mediaUrls: values.mediaUrls ?? [],
    });
    return { error: result.error };
  };

  const handleDeleteRecipe = async () => {
    if (!recipe) return;
    const confirmed = await confirmAction({
      title: 'Remove Recipe',
      message: `Are you sure you want to remove "${recipe.title}" from this volume? This cannot be undone.`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!confirmed) return;

    const result = await deleteRecipe(recipe.id);
    if (result.error) {
      showMessage('Could not remove recipe', result.error.message || 'Please try again.');
    } else {
      router.back();
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text variant="bodySmall" style={styles.loadingText}>Unfolding recipe folio...</Text>
      </SafeAreaView>
    );
  }

  if (error || !recipe) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text variant="h2" style={styles.errorTitle}>Recipe Not Found</Text>
        <Text variant="bodyMedium" style={styles.errorSubtitle}>
          {error?.message || 'This recipe folio could not be found.'}
        </Text>
        <Button label="Go Back" variant="primary" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner />
        {/* Navigation Bar */}
        <View style={styles.navBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Back to cookbook volume"
          >
            <Text variant="bodyMedium" style={styles.backButtonText}>← Volume</Text>
          </Pressable>

          <View style={styles.navActions}>
            <Pressable
              onPress={handleToggleFavorite}
              style={styles.favoriteButton}
              accessibilityRole="button"
              accessibilityState={{ selected: recipe.isFavorite }}
              accessibilityLabel={recipe.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              testID="recipe-favorite"
            >
              <Text style={[styles.starIcon, recipe.isFavorite && styles.starIconActive]}>
                {recipe.isFavorite ? '★' : '☆'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setIsEditVisible(true)}
              style={styles.editButton}
              accessibilityRole="button"
              accessibilityLabel="Edit recipe"
            >
              <Text variant="caption" style={styles.editButtonText}>Edit</Text>
            </Pressable>

            <Pressable
              onPress={handleDeleteRecipe}
              style={styles.deleteButton}
              accessibilityRole="button"
              accessibilityLabel="Delete recipe"
            >
              <Text variant="caption" style={styles.deleteButtonText}>Delete</Text>
            </Pressable>
          </View>
        </View>

        {/* Recipe Title & Header Card */}
        <Card style={styles.headerCard}>
          <Text variant="caption" style={styles.kicker}>RECIPE FOLIO</Text>
          <Text variant="h1" style={styles.title}>{recipe.title}</Text>

          <View style={styles.metaRow}>
            {recipe.difficulty ? (
              <View style={styles.badge}>
                <Text variant="caption" style={styles.badgeText}>{recipe.difficulty}</Text>
              </View>
            ) : null}

            {recipe.prepTime ? (
              <View style={styles.badge}>
                <Text variant="caption" style={styles.badgeText}>⏱ {recipe.prepTime}</Text>
              </View>
            ) : null}

            <Text variant="caption" style={styles.dateText}>
              Inscribed {new Date(recipe.createdAt).toLocaleDateString()}
            </Text>
          </View>
        </Card>

        {recipe.mediaUrls && recipe.mediaUrls.length > 0 ? (
          <MediaGallery urls={recipe.mediaUrls} />
        ) : null}

        <View style={styles.cookButtonWrapper}>
          <Button
            label="Start Cooking"
            onPress={() => router.push(`/cook/${recipe.id}` as any)}
            style={styles.cookButton}
            textStyle={styles.cookButtonText}
            accessibilityLabel="Start step-by-step cooking mode"
          />
        </View>

        {/* Ingredients Checklist */}
        <View style={styles.sectionHeader}>
          <Text variant="h2" style={styles.sectionTitle}>Ingredients</Text>
          <Text variant="caption" style={styles.sectionHint}>
            Tap to mark as prepped
          </Text>
        </View>

        <Card style={styles.ingredientsCard}>
          {recipe.ingredients.map((ingredient, index) => {
            const isChecked = !!checkedIngredients[index];
            return (
              <Pressable
                key={index}
                onPress={() => handleToggleIngredient(index)}
                style={styles.ingredientRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isChecked }}
              >
                <View style={[styles.checkbox, isChecked && styles.checkboxActive]}>
                  {isChecked ? <Text style={styles.checkmarkText}>✓</Text> : null}
                </View>
                <Text
                  variant="bodyMedium"
                  style={[
                    styles.ingredientText,
                    isChecked && styles.ingredientChecked,
                  ]}
                >
                  {ingredient}
                </Text>
              </Pressable>
            );
          })}
        </Card>

        {/* Instructions / Method */}
        <View style={styles.sectionHeader}>
          <Text variant="h2" style={styles.sectionTitle}>Preparation & Method</Text>
        </View>

        <Card style={styles.instructionsCard}>
          <Text variant="bodyLarge" style={styles.instructionsText}>
            {recipe.instructions}
          </Text>
        </Card>
      </ScrollView>

      <RecipeFormModal
        visible={isEditVisible}
        bookId={recipe.bookId}
        mode="edit"
        initialRecipe={recipe}
        onClose={() => setIsEditVisible(false)}
        onSubmit={handleUpdateRecipe}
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
  favoriteButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  starIcon: {
    fontSize: 26,
    color: Colors.border,
  },
  starIconActive: {
    color: '#EAB308',
  },
  editButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  editButtonText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  deleteButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: Colors.muted,
  },
  headerCard: {
    marginBottom: Typography.spacing.lg,
    padding: Typography.spacing.lg,
  },
  kicker: {
    color: Colors.accent,
    letterSpacing: 2,
    fontWeight: '700',
    marginBottom: Typography.spacing.xs,
  },
  title: {
    color: Colors.ink,
    marginBottom: Typography.spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: '#F5F5F4',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  dateText: {
    color: Colors.muted,
    marginLeft: 'auto',
  },
  cookButtonWrapper: {
    marginBottom: Typography.spacing.xl,
  },
  cookButton: {
    minHeight: 56,
    borderRadius: 10,
  },
  cookButtonText: {
    fontSize: 18,
    letterSpacing: 0.3,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Typography.spacing.sm,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  sectionHint: {
    color: Colors.muted,
  },
  ingredientsCard: {
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.xl,
    gap: Typography.spacing.md,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    minHeight: 36,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.paper,
  },
  checkboxActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  checkmarkText: {
    color: Colors.paper,
    fontSize: 14,
    fontWeight: 'bold',
  },
  ingredientText: {
    color: Colors.ink,
    flex: 1,
  },
  ingredientChecked: {
    color: Colors.muted,
    textDecorationLine: 'line-through',
  },
  instructionsCard: {
    padding: Typography.spacing.lg,
    marginBottom: Typography.spacing.xxl,
  },
  instructionsText: {
    color: Colors.ink,
    lineHeight: 28,
  },
});
