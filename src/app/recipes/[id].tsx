import { BackLink } from '@/components/ui/BackLink';
import { ShareButton } from '@/features/share';
import React, { useState } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { displayRecipeTime } from '@/lib/time';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors, Typography, themedStyles, wash, glass } from '@/theme';
import { confirmAction, showMessage } from '@/lib/dialogs';
import { MediaGallery } from '@/features/media';
import { IngredientSheet, OfflineBanner, hasIngredientHelp } from '@/features/cooking';
import {
  PrintUnavailableError,
  TagList,
  exportRecipe,
  useRecipe,
  useRecipes,
  RecipeFormModal,
  type ExportMode,
  type RecipeFormValues,
} from '@/features/recipes';
import { useBook } from '@/features/books';
import { ReviewBanner } from '@/features/recipes/components/ReviewBanner';
import { useTranslation } from 'react-i18next';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const { recipe, isLoading, error } = useRecipe(id);
  const { book } = useBook(recipe?.bookId);
  const { updateRecipe, deleteRecipe, toggleFavorite } = useRecipes(recipe?.bookId);
  const [checkedState, setCheckedState] = useState<{
    id?: string;
    checked: Record<number, boolean>;
  }>({ checked: {} });
  const checkedIngredients = checkedState.id === id ? checkedState.checked : {};
  const [isEditVisible, setIsEditVisible] = useState(false);
  const [infoFor, setInfoFor] = useState<string | null>(null);
  const [exporting, setExporting] = useState<ExportMode | null>(null);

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
    if (!recipe) return { error: new Error(t('recipe.notLoaded')) };
    const result = await updateRecipe(recipe.id, {
      // Editing a recipe read in bulk counts as checking it.
      needsReview: false,
      title: values.title,
      ingredients: values.ingredients,
      instructions: values.instructions,
      prepTime: values.prepTime ?? '',
      difficulty: values.difficulty ?? null,
      mediaUrls: values.mediaUrls ?? [],
      tags: values.tags ?? [],
      ingredientSteps: values.ingredientSteps ?? null,
    });
    return { error: result.error };
  };

  const handleExport = async (mode: ExportMode) => {
    if (!recipe) return;
    setExporting(mode);
    try {
      await exportRecipe(recipe, mode, book?.title);
    } catch (error) {
      if (error instanceof PrintUnavailableError) showMessage(t('print.failedTitle'), t('print.unavailable'));
      // Closing the share sheet without choosing anything isn't an error.
      else if (!/cancel/i.test(String((error as Error)?.message))) showMessage(t('print.failedTitle'), t('print.failed'));
    } finally {
      setExporting(null);
    }
  };

  const handleDeleteRecipe = async () => {
    if (!recipe) return;
    const confirmed = await confirmAction({
      title: t('recipe.removeTitle'),
      message: t('recipe.removeMessage', { title: recipe.title }),
      confirmLabel: t('recipe.removeConfirm'),
      destructive: true,
    });
    if (!confirmed) return;

    const result = await deleteRecipe(recipe.id);
    if (result.error) {
      showMessage(t('recipe.removeFailed'), result.error.message || t('common.tryAgain'));
    } else {
      router.back();
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text variant="bodySmall" style={styles.loadingText}>{t('recipe.loading')}</Text>
      </SafeAreaView>
    );
  }

  if (error || !recipe) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text variant="h2" style={styles.errorTitle}>{t('recipe.notFoundTitle')}</Text>
        <Text variant="bodyMedium" style={styles.errorSubtitle}>
          {error?.message || t('recipe.notFoundText')}
        </Text>
        <Button label={t('common.goBack')} variant="primary" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner />
        {/* Navigation Bar */}
        <View style={styles.navBar}>
          <BackLink onPress={() => router.back()} label={t('recipe.back')} accessibilityLabel={t('recipe.backLabel')} />

          <View style={styles.navActions}>
            <ShareButton kind="recipe" targetId={recipe.id} title={recipe.title} />
            <Pressable
              onPress={handleToggleFavorite}
              style={styles.favoriteButton}
              accessibilityRole="button"
              accessibilityState={{ selected: recipe.isFavorite }} aria-pressed={recipe.isFavorite}
              accessibilityLabel={recipe.isFavorite ? t('recipe.favoriteRemove') : t('recipe.favoriteAdd')}
              testID="recipe-favorite"
            >
              <Ionicons
                name={recipe.isFavorite ? 'heart' : 'heart-outline'}
                size={26}
                color={recipe.isFavorite ? Colors.accent : Colors.muted}
              />
            </Pressable>

            <Pressable
              onPress={() => setIsEditVisible(true)}
              style={styles.editButton}
              accessibilityRole="button"
              accessibilityLabel={t('recipe.editLabel')}
              testID="recipe-edit"
            >
              <Text variant="caption" style={styles.editButtonText}>{t('common.edit')}</Text>
            </Pressable>

            <Pressable
              onPress={handleDeleteRecipe}
              style={styles.deleteButton}
              accessibilityRole="button"
              accessibilityLabel={t('recipe.deleteLabel')}
            >
              <Text variant="caption" style={styles.deleteButtonText}>{t('common.delete')}</Text>
            </Pressable>
          </View>
        </View>

        {recipe.needsReview ? (
          <ReviewBanner
            onConfirm={() => updateRecipe(recipe.id, { needsReview: false })}
            onEdit={() => setIsEditVisible(true)}
          />
        ) : null}

        {/* Recipe Title & Header Card */}
        <Card style={styles.headerCard}>
          <Text autoDirection variant="h1" style={styles.title}>{recipe.title}</Text>

          <View style={styles.metaRow}>
            {recipe.difficulty ? (
              <View style={styles.badge}>
                <Text variant="caption" style={styles.badgeText}>{t(`difficulty.${recipe.difficulty}`)}</Text>
              </View>
            ) : null}

            {recipe.prepTime ? (
              <View style={styles.badge}>
                <Text variant="caption" style={styles.badgeText}>⏱ {displayRecipeTime(recipe.prepTime, t)}</Text>
              </View>
            ) : null}

            <Text variant="caption" style={styles.dateText}>
              {t('recipe.inscribed', { date: new Date(recipe.createdAt).toLocaleDateString(i18n.language) })}
            </Text>
          </View>
          <TagList tags={recipe.tags ?? []} style={styles.tagList} testID="recipe-tags" />
        </Card>

        {recipe.mediaUrls && recipe.mediaUrls.length > 0 ? (
          <MediaGallery urls={recipe.mediaUrls} />
        ) : null}

        <View style={styles.cookButtonWrapper}>
          <Button
            label={t('recipe.startCooking')}
            onPress={() => router.push(`/cook/${recipe.id}` as any)}
            style={styles.cookButton}
            textStyle={styles.cookButtonText}
            accessibilityLabel={t('recipe.startCookingLabel')}
          />
        </View>

        {/* Print, or keep a PDF copy */}
        <View style={styles.exportRow}>
          {(Platform.OS === 'web' ? (['print'] as const) : (['print', 'pdf'] as const)).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => void handleExport(mode)}
              disabled={exporting !== null}
              style={({ pressed }) => [styles.exportButton, pressed && styles.exportPressed]}
              accessibilityRole="button"
              accessibilityState={{ busy: exporting === mode }}
              testID={`recipe-export-${mode}`}
            >
              {exporting === mode ? (
                <ActivityIndicator size="small" color={Colors.accent} />
              ) : (
                <Ionicons name={mode === 'print' ? 'print-outline' : 'document-text-outline'} size={20} color={Colors.accent} />
              )}
              <Text variant="bodyMedium" style={styles.exportText}>
                {exporting === mode
                  ? t('print.preparing')
                  : mode === 'pdf'
                    ? t('print.savePdf')
                    : Platform.OS === 'web'
                      ? t('print.printOrSave')
                      : t('print.print')}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Ingredients Checklist */}
        <View style={styles.sectionHeader}>
          <Text variant="h2" style={styles.sectionTitle}>{t('recipe.ingredients')}</Text>
          <Text variant="caption" style={styles.sectionHint}>
            {t('recipe.ingredientsHint')}
          </Text>
        </View>

        <Card style={styles.ingredientsCard}>
          {recipe.ingredients.map((ingredient, index) => {
            const isChecked = !!checkedIngredients[index];
            return (
              <View key={index} style={styles.ingredientLine}>
                <Pressable
                  onPress={() => handleToggleIngredient(index)}
                  style={styles.ingredientRow}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isChecked }}
                >
                  <View style={[styles.checkbox, isChecked && styles.checkboxActive]}>
                    {isChecked ? <Ionicons name="checkmark" size={14} color={Colors.onAccent} /> : null}
                  </View>
                  <Text
                    autoDirection
                    variant="bodyMedium"
                    style={[
                      styles.ingredientText,
                      isChecked && styles.ingredientChecked,
                    ]}
                  >
                    {ingredient}
                  </Text>
                </Pressable>
                {hasIngredientHelp(ingredient) ? (
                  <Pressable
                    onPress={() => setInfoFor(ingredient)}
                    hitSlop={4}
                    style={({ pressed }) => [styles.infoButton, pressed && styles.infoPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={t('cook.ingredientInfo', { name: ingredient })}
                    testID={`recipe-ingredient-info-${index}`}
                  >
                    <Ionicons name="information-circle-outline" size={22} color={Colors.accent} />
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </Card>

        {/* Instructions / Method */}
        <View style={styles.sectionHeader}>
          <Text variant="h2" style={styles.sectionTitle}>{t('recipe.method')}</Text>
        </View>

        <Card style={styles.instructionsCard}>
          <Text autoDirection variant="bodyLarge" style={styles.instructionsText}>
            {recipe.instructions}
          </Text>
        </Card>
      </ScrollView>

      <IngredientSheet ingredient={infoFor} onClose={() => setInfoFor(null)} />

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

const styles = themedStyles((Colors) => ({
  tagList: {
    marginTop: Typography.spacing.md,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.lg,
    // On a computer the page keeps a reading width, so buttons aren't stretched edge to edge.
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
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
    color: Colors.star,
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
    backgroundColor: Colors.buttonSecondary,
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
  exportRow: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    marginTop: -Typography.spacing.sm,
    marginBottom: Typography.spacing.xl,
  },
  exportButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Typography.spacing.xs,
    minHeight: 46,
    paddingHorizontal: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  exportPressed: {
    backgroundColor: Colors.accentSoft,
  },
  exportText: {
    color: Colors.accent,
    fontWeight: '600',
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
  ingredientLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoPressed: {
    backgroundColor: Colors.accentSoft,
  },
  ingredientsCard: {
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.xl,
    gap: Typography.spacing.md,
  },
  ingredientRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    minHeight: 44,
  },
  // Round checks, as in Reminders and in cooking mode.
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass(Colors),
  },
  checkboxActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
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
}));
