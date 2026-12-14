import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography } from '@/theme';
import { useRecipe } from '@/features/recipes';
import {
  OfflineBanner,
  TimerDock,
  ingredientsForStep,
  splitInstructions,
  timerStore,
  timesInStep,
  type CookingTimer,
} from '@/features/cooking';

const PRESET_MINUTES = [1, 5, 10, 15, 20, 30, 45, 60];

/** "25 min", "1 hr 15 min", "30 sec" in the app's language. */
function durationText(seconds: number, t: TFunction): string {
  if (seconds < 60) return t('cook.secondsShort', { count: seconds });
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours && minutes) return t('cook.hoursShort', { hours, minutes });
  if (hours) return t('cook.hoursOnly', { count: hours });
  return t('cook.minutesShort', { count: minutes });
}

/**
 * Cooking mode: one step at a time, readable from across the kitchen. Each step
 * shows only the ingredients it uses and offers a timer for any time it mentions.
 */
export default function CookingModeScreen() {
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { recipe, isLoading } = useRecipe(id);

  const steps = useMemo(() => splitInstructions(recipe?.instructions ?? ''), [recipe?.instructions]);

  const [stepState, setStepState] = useState<{ id?: string; index: number }>({ index: 0 });
  const stepIndex = stepState.id === id ? stepState.index : 0;
  const [checkedState, setCheckedState] = useState<{ id?: string; checked: Record<number, boolean> }>({ checked: {} });
  const checked = checkedState.id === id ? checkedState.checked : {};
  const [showAll, setShowAll] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');

  const ingredients = useMemo(() => recipe?.ingredients ?? [], [recipe?.ingredients]);
  const currentStep = steps[stepIndex] ?? recipe?.instructions ?? '';
  const stepIngredients = useMemo(() => ingredientsForStep(currentStep, ingredients), [currentStep, ingredients]);
  const stepTimes = useMemo(() => timesInStep(currentStep), [currentStep]);

  const alertFor = useCallback(
    (timer: Pick<CookingTimer, 'label' | 'recipeTitle' | 'durationMs'>) => ({
      title: t('cook.alertTitle', { label: timer.label }),
      body: t('cook.alertBody', { recipe: timer.recipeTitle, time: durationText(Math.round(timer.durationMs / 1000), t) }),
    }),
    [t]
  );

  if (!recipe) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        {isLoading ? (
          <>
            <ActivityIndicator size="large" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.mutedText}>
              {t('cook.loading')}
            </Text>
          </>
        ) : (
          <>
            <Text variant="h2" style={styles.errorTitle}>
              {t('cook.unavailableTitle')}
            </Text>
            <Text variant="bodyMedium" style={styles.errorSubtitle}>
              {t('cook.unavailableText')}
            </Text>
            <Button label={t('common.goBack')} variant="primary" onPress={() => router.back()} />
          </>
        )}
      </SafeAreaView>
    );
  }

  const totalSteps = Math.max(steps.length, 1);
  const isLastStep = stepIndex >= totalSteps - 1;

  const goTo = (index: number) => {
    setStepState({ id, index: Math.min(Math.max(index, 0), totalSteps - 1) });
    setShowAll(false);
    setCustomOpen(false);
  };

  const toggleIngredient = (index: number) => {
    setCheckedState((previous) => {
      const base = previous.id === id ? previous.checked : {};
      return { id, checked: { ...base, [index]: !base[index] } };
    });
  };

  const startTimer = (seconds: number) => {
    const label = t('cook.stepLabel', { number: stepIndex + 1 });
    void timerStore.start({
      recipeId: recipe.id,
      recipeTitle: recipe.title,
      label,
      seconds,
      alert: alertFor({ label, recipeTitle: recipe.title, durationMs: seconds * 1000 }),
    });
    setCustomOpen(false);
    setCustomMinutes('');
  };

  const customValue = Number(customMinutes.replace(',', '.'));
  const customValid = Number.isFinite(customValue) && customValue > 0 && customValue <= 24 * 60;

  const renderIngredient = (index: number, prefix: string) => {
    const isChecked = !!checked[index];
    return (
      <Pressable
        key={`${prefix}-${index}`}
        onPress={() => toggleIngredient(index)}
        style={styles.ingredientRow}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isChecked }}
        accessibilityLabel={ingredients[index]}
        testID={`${prefix}-ingredient-${index}`}
      >
        <View style={[styles.checkbox, isChecked && styles.checkboxActive]}>
          {isChecked ? <Text style={styles.checkmark}>✓</Text> : null}
        </View>
        <Text variant="bodyLarge" style={[styles.ingredientText, isChecked && styles.ingredientChecked]}>
          {ingredients[index]}
        </Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top bar: exit, recipe name */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.exitButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('cook.exitLabel')}
          hitSlop={6}
          testID="cook-exit"
        >
          <Text variant="h3" style={styles.exitGlyph}>
            ×
          </Text>
        </Pressable>
        <Text variant="h3" style={styles.recipeTitle} numberOfLines={1}>
          {recipe.title}
        </Text>
        <View style={styles.exitButton} />
      </View>

      <OfflineBanner />

      {/* One segment per step; tap a segment to jump there. */}
      <View style={styles.segments} accessibilityRole="adjustable">
        {Array.from({ length: totalSteps }, (_, index) => (
          <Pressable
            key={index}
            onPress={() => goTo(index)}
            accessibilityRole="button"
            accessibilityLabel={t('cook.goToStep', { number: index + 1 })}
            accessibilityState={{ selected: index === stepIndex }}
            hitSlop={{ top: 12, bottom: 12 }}
            style={[
              styles.segment,
              index < stepIndex && styles.segmentDone,
              index === stepIndex && styles.segmentCurrent,
            ]}
            testID={`cook-segment-${index}`}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} testID="cook-scroll">
        {/* Step number and text */}
        <View style={styles.stepHead}>
          <Text style={styles.stepNumber} testID="cook-step-number">
            {stepIndex + 1}
          </Text>
          <Text variant="bodyMedium" style={styles.stepOf}>
            {t('cook.ofTotal', { total: totalSteps })}
          </Text>
        </View>
        <Text style={styles.stepText} accessibilityLiveRegion="polite" testID="cook-step-text">
          {currentStep}
        </Text>

        {/* Timers for the times this step mentions, plus a custom one */}
        <View style={styles.timerRow}>
          {stepTimes.map((time) => (
            <Pressable
              key={time.seconds}
              onPress={() => startTimer(time.seconds)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.timerChip, pressed && styles.pressed]}
              testID={`cook-start-timer-${time.seconds}`}
            >
              <Text variant="bodyMedium" style={styles.timerChipText}>
                {`⏱ ${t('cook.startTimer', { time: durationText(time.seconds, t) })}`}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => setCustomOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: customOpen }}
            style={({ pressed }) => [styles.customChip, pressed && styles.pressed]}
            testID="cook-custom-timer"
          >
            <Text variant="bodyMedium" style={styles.customChipText}>
              {`+ ${t('cook.setTimer')}`}
            </Text>
          </Pressable>
        </View>

        {customOpen ? (
          <View style={styles.customPanel} testID="cook-custom-panel">
            <View style={styles.presets}>
              {PRESET_MINUTES.map((minutes) => (
                <Pressable
                  key={minutes}
                  onPress={() => startTimer(minutes * 60)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.preset, pressed && styles.pressed]}
                  testID={`cook-preset-${minutes}`}
                >
                  <Text variant="bodyMedium" style={styles.presetText}>
                    {durationText(minutes * 60, t)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.customRow}>
              <TextInput
                value={customMinutes}
                onChangeText={setCustomMinutes}
                placeholder={t('cook.customMinutes')}
                placeholderTextColor={Colors.muted}
                keyboardType="numeric"
                style={styles.customInput}
                accessibilityLabel={t('cook.customMinutes')}
                onSubmitEditing={() => customValid && startTimer(Math.round(customValue * 60))}
                testID="cook-custom-minutes"
              />
              <Button
                label={t('cook.start')}
                variant="primary"
                disabled={!customValid}
                onPress={() => startTimer(Math.round(customValue * 60))}
                testID="cook-custom-start"
              />
            </View>
          </View>
        ) : null}

        {/* The ingredients this step uses */}
        {stepIngredients.length ? (
          <View style={styles.stepIngredients} testID="cook-step-ingredients">
            <Text variant="bodySmall" style={styles.sectionLabel}>
              {t('cook.forThisStep')}
            </Text>
            {stepIngredients.map((index) => renderIngredient(index, 'step'))}
          </View>
        ) : null}

        {ingredients.length ? (
          <>
            <Pressable
              onPress={() => setShowAll((visible) => !visible)}
              style={styles.allToggle}
              accessibilityRole="button"
              accessibilityState={{ expanded: showAll }}
              testID="cook-all-ingredients"
            >
              <Text variant="bodyMedium" style={styles.allToggleText}>
                {t('cook.allIngredients', { count: ingredients.length })}
              </Text>
              <View style={[styles.chevron, showAll && styles.chevronOpen]} />
            </Pressable>
            {showAll ? <View style={styles.allList}>{ingredients.map((_, index) => renderIngredient(index, 'all'))}</View> : null}
          </>
        ) : null}
      </ScrollView>

      <TimerDock alertFor={alertFor} />

      <View style={styles.footer}>
        <Button
          label={t('cook.back')}
          variant="outline"
          onPress={() => goTo(stepIndex - 1)}
          disabled={stepIndex === 0}
          style={styles.footerButton}
          testID="cook-back"
        />
        <Button
          label={isLastStep ? t('cook.finish') : t('cook.next')}
          variant="primary"
          onPress={() => (isLastStep ? router.back() : goTo(stepIndex + 1))}
          style={styles.footerNextButton}
          testID="cook-next"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    paddingHorizontal: Typography.spacing.md,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.paper,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Typography.spacing.lg,
  },
  mutedText: {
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
  pressed: {
    opacity: 0.75,
  },

  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    paddingVertical: Typography.spacing.xs,
  },
  exitButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitGlyph: {
    color: Colors.ink,
    fontSize: 30,
    lineHeight: 34,
  },
  recipeTitle: {
    flex: 1,
    color: Colors.ink,
    textAlign: 'center',
  },

  // Progress
  segments: {
    flexDirection: 'row',
    gap: 4,
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.md,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  segmentDone: {
    backgroundColor: Colors.accent,
  },
  segmentCurrent: {
    backgroundColor: Colors.ink,
  },

  content: {
    paddingBottom: Typography.spacing.lg,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },

  // Step
  stepHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Typography.spacing.sm,
  },
  stepNumber: {
    fontFamily: Typography.heading,
    fontWeight: '700',
    fontSize: 72,
    lineHeight: 80,
    color: Colors.accent,
  },
  stepOf: {
    color: Colors.muted,
  },
  stepText: {
    fontFamily: Typography.body,
    fontSize: 26,
    lineHeight: 38,
    color: Colors.ink,
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.lg,
  },

  // Timer buttons
  timerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
  },
  timerChip: {
    minHeight: 48,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
  },
  timerChipText: {
    color: Colors.paper,
    fontWeight: '700',
  },
  customChip: {
    minHeight: 48,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  customChipText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  customPanel: {
    padding: Typography.spacing.md,
    borderRadius: 16,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Typography.spacing.md,
    marginTop: -Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
  },
  preset: {
    minHeight: Typography.minTap,
    minWidth: 72,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 22,
    backgroundColor: Colors.buttonSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  customInput: {
    flex: 1,
    minHeight: Typography.minTap,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Typography.spacing.md,
    fontFamily: Typography.body,
    fontSize: Typography.sizes.bodyLarge,
    color: Colors.ink,
    backgroundColor: Colors.paper,
  },

  // Ingredients
  stepIngredients: {
    backgroundColor: Colors.buttonSecondary,
    borderRadius: 16,
    paddingVertical: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
    marginBottom: Typography.spacing.md,
  },
  sectionLabel: {
    color: Colors.accent,
    fontWeight: '700',
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.xs,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    minHeight: 48,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: Colors.muted,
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
    fontWeight: '700',
  },
  ingredientText: {
    color: Colors.ink,
    flex: 1,
  },
  ingredientChecked: {
    color: Colors.muted,
    textDecorationLine: 'line-through',
  },
  allToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.xs,
  },
  allToggleText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  chevron: {
    width: 9,
    height: 9,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: Colors.ink,
    transform: [{ rotate: '45deg' }],
    marginTop: -4,
    marginHorizontal: 4,
  },
  chevronOpen: {
    transform: [{ rotate: '-135deg' }],
    marginTop: 4,
  },
  allList: {
    paddingHorizontal: Typography.spacing.md,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    gap: Typography.spacing.md,
    paddingTop: Typography.spacing.sm,
    paddingBottom: Typography.spacing.md,
  },
  footerButton: {
    flex: 1,
    minHeight: 56,
  },
  footerNextButton: {
    flex: 2,
    minHeight: 56,
  },
});
