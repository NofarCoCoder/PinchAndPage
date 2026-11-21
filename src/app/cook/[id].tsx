import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors, Typography } from '@/theme';
import { useRecipe } from '@/features/recipes';
import { OfflineBanner, splitInstructions } from '@/features/cooking';

export default function CookingModeScreen() {
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { recipe, isLoading } = useRecipe(id);

  const steps = useMemo(
    () => splitInstructions(recipe?.instructions ?? ''),
    [recipe?.instructions]
  );

  const [stepState, setStepState] = useState<{ id?: string; index: number }>({ index: 0 });
  const stepIndex = stepState.id === id ? stepState.index : 0;
  const [checkedState, setCheckedState] = useState<{
    id?: string;
    checked: Record<number, boolean>;
  }>({ checked: {} });
  const checkedIngredients = checkedState.id === id ? checkedState.checked : {};
  const [showIngredients, setShowIngredients] = useState(true);

  if (!recipe) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        {isLoading ? (
          <>
            <ActivityIndicator size="large" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.loadingText}>
              Setting the page...
            </Text>
          </>
        ) : (
          <>
            <Text variant="h2" style={styles.errorTitle}>
              Recipe Not Available
            </Text>
            <Text variant="bodyMedium" style={styles.errorSubtitle}>
              Open this recipe once while online so it can be saved for offline cooking.
            </Text>
            <Button label="Go Back" variant="primary" onPress={() => router.back()} />
          </>
        )}
      </SafeAreaView>
    );
  }

  const totalSteps = Math.max(steps.length, 1);
  const isLastStep = stepIndex >= totalSteps - 1;
  const currentStep = steps[stepIndex] ?? recipe.instructions;

  const updateStep = (change: (index: number) => number) => {
    setStepState((previous) => {
      const current = previous.id === id ? previous.index : 0;
      return { id, index: change(current) };
    });
  };

  const goNext = () => {
    if (isLastStep) {
      router.back();
      return;
    }
    updateStep((index) => Math.min(index + 1, totalSteps - 1));
  };

  const goBack = () => updateStep((index) => Math.max(index - 1, 0));

  const toggleIngredient = (index: number) => {
    setCheckedState((previous) => {
      const base = previous.id === id ? previous.checked : {};
      return { id, checked: { ...base, [index]: !base[index] } };
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.exitButton}
          accessibilityRole="button"
          accessibilityLabel="Exit cooking mode"
        >
          <Text variant="bodyMedium" style={styles.exitText}>
            ← Exit
          </Text>
        </Pressable>
        <Text variant="caption" style={styles.modeLabel}>
          COOKING MODE
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <OfflineBanner />

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { flex: (stepIndex + 1) / totalSteps },
          ]}
        />
        <View style={{ flex: 1 - (stepIndex + 1) / totalSteps }} />
      </View>

      <View style={styles.stepMetaRow}>
        <Text variant="caption" style={styles.stepMeta}>
          STEP {stepIndex + 1} OF {totalSteps}
        </Text>
        <Text variant="caption" style={styles.recipeTitle} numberOfLines={1}>
          {recipe.title}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.stepCard}>
          <Text
            variant="bodyLarge"
            style={styles.stepText}
            accessibilityLiveRegion="polite"
          >
            {currentStep}
          </Text>
        </Card>

        {recipe.ingredients.length > 0 ? (
          <>
            <Pressable
              onPress={() => setShowIngredients((visible) => !visible)}
              style={styles.ingredientsToggle}
              accessibilityRole="button"
              accessibilityLabel={
                showIngredients ? 'Hide ingredients checklist' : 'Show ingredients checklist'
              }
            >
              <Text variant="bodyMedium" style={styles.toggleLabel}>
                Ingredients ({recipe.ingredients.length})
              </Text>
              <Text variant="bodyMedium" style={styles.toggleHint}>
                {showIngredients ? 'Hide' : 'Show'}
              </Text>
            </Pressable>

            {showIngredients ? (
              <Card style={styles.ingredientsCard}>
                {recipe.ingredients.map((ingredient, index) => {
                  const isChecked = !!checkedIngredients[index];
                  return (
                    <Pressable
                      key={`${ingredient}-${index}`}
                      onPress={() => toggleIngredient(index)}
                      style={styles.ingredientRow}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isChecked }}
                      accessibilityLabel={ingredient}
                    >
                      <View style={[styles.checkbox, isChecked && styles.checkboxActive]}>
                        {isChecked ? <Text style={styles.checkmark}>✓</Text> : null}
                      </View>
                      <Text
                        variant="bodyMedium"
                        style={[styles.ingredientText, isChecked && styles.ingredientChecked]}
                      >
                        {ingredient}
                      </Text>
                    </Pressable>
                  );
                })}
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label="Back"
          variant="outline"
          onPress={goBack}
          disabled={stepIndex === 0}
          style={styles.footerButton}
        />
        <Button
          label={isLastStep ? 'Finish' : 'Next'}
          variant="primary"
          onPress={goNext}
          style={styles.footerButton}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    paddingHorizontal: Typography.spacing.lg,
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
    textAlign: 'center',
  },
  errorSubtitle: {
    color: Colors.muted,
    textAlign: 'center',
    marginBottom: Typography.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Typography.spacing.sm,
  },
  exitButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    minWidth: 72,
  },
  exitText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  modeLabel: {
    color: Colors.muted,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  headerSpacer: {
    minWidth: 72,
  },
  progressTrack: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
    overflow: 'hidden',
    marginBottom: Typography.spacing.sm,
  },
  progressFill: {
    backgroundColor: Colors.accent,
  },
  stepMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
    gap: Typography.spacing.sm,
  },
  stepMeta: {
    color: Colors.accent,
    fontWeight: '700',
    letterSpacing: 1,
  },
  recipeTitle: {
    color: Colors.muted,
    flexShrink: 1,
    textAlign: 'right',
  },
  container: {
    paddingBottom: Typography.spacing.lg,
  },
  stepCard: {
    minHeight: 220,
    justifyContent: 'center',
    paddingVertical: Typography.spacing.xl,
    paddingHorizontal: Typography.spacing.lg,
    marginBottom: Typography.spacing.lg,
  },
  stepText: {
    color: Colors.ink,
    fontSize: 26,
    lineHeight: 38,
  },
  ingredientsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.xs,
  },
  toggleLabel: {
    color: Colors.ink,
    fontWeight: '700',
  },
  toggleHint: {
    color: Colors.accent,
    fontWeight: '600',
  },
  ingredientsCard: {
    padding: Typography.spacing.md,
    marginTop: Typography.spacing.sm,
    gap: Typography.spacing.md,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    minHeight: 44,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 5,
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
  checkmark: {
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
  footer: {
    flexDirection: 'row',
    gap: Typography.spacing.md,
    paddingVertical: Typography.spacing.md,
    paddingBottom: Typography.spacing.lg,
  },
  footerButton: {
    flex: 1,
    minHeight: 56,
  },
});
