import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Animated, {
  FadeIn,
  FadeInLeft,
  FadeInRight,
  ReduceMotion,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useKeepAwake } from "expo-keep-awake";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Text } from "@/components/ui/Text";
import { Button } from "@/components/ui/Button";
import { PressableScale } from "@/components/ui/PressableScale";
import { speak, stopSpeaking } from "@/lib/speech";
import { successFeedback, tapFeedback } from "@/lib/haptics";
import { useLayoutDirection } from "@/i18n";
import { Colors, Typography, themedStyles, wash, glass } from "@/theme";
import { useQueryClient } from "@tanstack/react-query";
import {
  recipeQueryKey,
  recipeService,
  recipesQueryKey,
  useRecipe,
} from "@/features/recipes";
import type { Recipe } from "@/shared/types";
import {
  IngredientSheet,
  hasIngredientHelp,
  OfflineBanner,
  addDishPhoto,
  photoReminderStore,
  StepsEditor,
  type EditorTab,
  type RecipeLists,
  TimerDock,
  ingredientsForStep,
  ingredientsForStepWithChoices,
  splitInstructions,
  timerStore,
  timesInStep,
  type CookingTimer,
} from "@/features/cooking";

/** "25 min", "1 hr 15 min", "30 sec" in the app's language; an hour or more is never shown in minutes. */
function durationText(seconds: number, t: TFunction): string {
  if (seconds < 60) return t("cook.secondsShort", { count: seconds });
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours && minutes) return t("cook.hoursShort", { hours, minutes });
  if (hours) return t("cook.hoursOnly", { count: hours });
  return t("cook.minutesShort", { count: minutes });
}

/**
 * Cooking mode, readable from across the kitchen. It opens on every ingredient
 * the recipe needs, then shows one step at a time (swipe or tap Next) with only
 * the ingredients that step uses, a timer only when the step mentions a time,
 * and an optional voice that reads each step aloud. The screen stays awake
 * throughout. Finishing asks for a photo of the dish, and reminds you again
 * 10 minutes after the last timer ends.
 */
export default function CookingModeScreen() {
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const direction = useLayoutDirection();
  const { recipe, isLoading } = useRecipe(id);
  const steps = useMemo(
    () => splitInstructions(recipe?.instructions ?? ""),
    [recipe?.instructions],
  );

  // -1 is the ingredients page, steps.length is the finished page.
  const [stepState, setStepState] = useState<{
    id?: string;
    index: number;
    forward: boolean;
  }>({ index: -1, forward: true });
  const stepIndex = stepState.id === id ? stepState.index : -1;
  const [checkedState, setCheckedState] = useState<{
    id?: string;
    checked: Record<number, boolean>;
  }>({ checked: {} });
  const checked = checkedState.id === id ? checkedState.checked : {};
  const [showAll, setShowAll] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab | null>(null);
  const [infoFor, setInfoFor] = useState<string | null>(null);
  const [autoRead, setAutoRead] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [photoStatus, setPhotoStatus] = useState<
    "idle" | "uploading" | "saved" | "failed"
  >("idle");
  const queryClient = useQueryClient();

  // Stop the voice when leaving cooking mode.
  useEffect(() => () => stopSpeaking(), []);

  const ingredients = useMemo(
    () => recipe?.ingredients ?? [],
    [recipe?.ingredients],
  );
  const currentStep = steps[stepIndex] ?? recipe?.instructions ?? "";
  const stepIngredients = useMemo(
    // The steps chosen in the recipe editor win; the rest are matched by the step's text.
    () =>
      steps.length
        ? ingredientsForStepWithChoices(stepIndex, steps, ingredients, recipe?.ingredientSteps)
        : ingredientsForStep(currentStep, ingredients),
    [stepIndex, steps, ingredients, recipe?.ingredientSteps, currentStep],
  );
  const stepTimes = useMemo(() => timesInStep(currentStep), [currentStep]);

  const alertFor = useCallback(
    (timer: Pick<CookingTimer, "label" | "recipeTitle" | "durationMs">) => ({
      title: t("cook.alertTitle", { label: timer.label }),
      body: t("cook.alertBody", {
        recipe: timer.recipeTitle,
        time: durationText(Math.round(timer.durationMs / 1000), t),
      }),
    }),
    [t],
  );

  if (!recipe) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        {isLoading ? (
          <>
            <ActivityIndicator size="large" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.mutedText}>
              {t("cook.loading")}
            </Text>
          </>
        ) : (
          <>
            <Text variant="h2" style={styles.errorTitle}>
              {t("cook.unavailableTitle")}
            </Text>
            <Text variant="bodyMedium" style={styles.errorSubtitle}>
              {t("cook.unavailableText")}
            </Text>
            <Button
              label={t("common.goBack")}
              variant="primary"
              onPress={() => router.back()}
            />
          </>
        )}
      </SafeAreaView>
    );
  }

  const totalSteps = Math.max(steps.length, 1);
  const stepText = (index: number) =>
    steps[index] ?? recipe.instructions ?? "";
  const onIntro = stepIndex < 0;
  const finished = stepIndex >= totalSteps;
  const isLastStep = stepIndex === totalSteps - 1;

  const readStep = (index: number) => {
    setSpeaking(true);
    speak(stepText(index), () => setSpeaking(false));
  };

  const goTo = (index: number) => {
    const next = Math.min(Math.max(index, -1), totalSteps);
    if (next === stepIndex) return;
    setStepState({ id, index: next, forward: next > stepIndex });
    setShowAll(false);
    if (autoRead && next >= 0 && next < totalSteps) readStep(next);
    else if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    }
  };

  const finish = () => {
    successFeedback();
    photoReminderStore.start(
      { recipeId: recipe.id, recipeTitle: recipe.title, bookId: recipe.bookId },
      {
        title: t("photo.notificationTitle"),
        body: t("photo.notificationBody", { recipe: recipe.title }),
      },
    );
    goTo(totalSteps);
  };

  const takePhotoNow = async () => {
    try {
      const result = await addDishPhoto(
        recipe.id,
        recipe.bookId,
        Platform.OS === "web" ? "library" : "camera",
        queryClient,
        () => setPhotoStatus("uploading"),
      );
      if (result === "saved") {
        successFeedback();
        setPhotoStatus("saved");
        photoReminderStore.clear();
      }
    } catch {
      setPhotoStatus("failed");
    }
  };

  const toggleSpeaking = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    } else readStep(stepIndex);
  };

  const toggleAutoRead = () => {
    tapFeedback();
    const turningOn = !autoRead;
    setAutoRead(turningOn);
    if (turningOn && !onIntro && !finished) readStep(stepIndex);
    if (!turningOn) {
      stopSpeaking();
      setSpeaking(false);
    }
  };

  // Swipe between steps: towards the reading direction moves forward.
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-24, 24])
    .failOffsetY([-18, 18])
    .onEnd((event) => {
      if (Math.abs(event.translationX) < 60) return;
      const towardsStart = direction === "rtl" ? event.translationX < 0 : event.translationX > 0;
      if (towardsStart) {
        if (stepIndex > -1 && !finished) goTo(stepIndex - 1);
      } else if (!finished) {
        if (isLastStep) finish();
        else goTo(stepIndex + 1);
      }
    });

  const saveLists = async (
    changes: Partial<RecipeLists>,
  ): Promise<string | null> => {
    const result = await recipeService.updateRecipe(recipe.id, {
      ...(changes.steps ? { instructions: changes.steps.join("\n") } : {}),
      // The editor moves each ingredient's chosen step along with it.
      ...(changes.ingredients ? { ingredients: changes.ingredients, ingredientSteps: changes.ingredientSteps ?? null } : {}),
    });
    if (result.error || !result.data) return t("cook.editor.saveFailed");
    const updated = result.data;
    queryClient.setQueryData(recipeQueryKey(recipe.id), updated);
    queryClient.setQueryData<Recipe[]>(
      recipesQueryKey(recipe.bookId),
      (previous) =>
        previous?.map((item) => (item.id === updated.id ? updated : item)),
    );
    queryClient.invalidateQueries({ queryKey: ["recipe-search"] });
    if (changes.steps && stepIndex >= 0) {
      setStepState({
        id,
        index: Math.min(stepIndex, changes.steps.length - 1),
        forward: true,
      });
    }
    // Ticks follow ingredient positions, so start them fresh after the list changes.
    if (changes.ingredients) setCheckedState({ id, checked: {} });
    setEditorTab(null);
    return null;
  };

  const toggleIngredient = (index: number) => {
    tapFeedback();
    setCheckedState((previous) => {
      const base = previous.id === id ? previous.checked : {};
      return { id, checked: { ...base, [index]: !base[index] } };
    });
  };

  const startTimer = (seconds: number) => {
    const label = t("cook.stepLabel", { number: stepIndex + 1 });
    void timerStore.start({
      recipeId: recipe.id,
      recipeTitle: recipe.title,
      label,
      seconds,
      alert: alertFor({
        label,
        recipeTitle: recipe.title,
        durationMs: seconds * 1000,
      }),
    });
  };

  const renderIngredient = (index: number, prefix: string) => {
    const isChecked = !!checked[index];
    return (
      <View key={`${prefix}-${index}`} style={styles.ingredientRow}>
        <Pressable
          onPress={() => toggleIngredient(index)}
          style={styles.ingredientMain}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isChecked }}
          accessibilityLabel={ingredients[index]}
          testID={`${prefix}-ingredient-${index}`}
        >
          <View style={[styles.checkbox, isChecked && styles.checkboxActive]}>
            {isChecked ? (
              <Ionicons name="checkmark" size={16} color={Colors.onAccent} />
            ) : null}
          </View>
          <Text
            autoDirection
            variant="bodyLarge"
            style={[styles.ingredientText, isChecked && styles.ingredientChecked]}
          >
            {ingredients[index]}
          </Text>
        </Pressable>
        {hasIngredientHelp(ingredients[index]) ? (
          <Pressable
            onPress={() => setInfoFor(ingredients[index])}
            hitSlop={4}
            style={({ pressed }) => [styles.infoButton, pressed && styles.infoPressed]}
            accessibilityRole="button"
            accessibilityLabel={t("cook.ingredientInfo", { name: ingredients[index] })}
            testID={`${prefix}-ingredient-info-${index}`}
          >
            <Ionicons name="information-circle-outline" size={24} color={Colors.accent} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  const entering = (stepState.forward
    ? direction === "rtl" ? FadeInLeft : FadeInRight
    : direction === "rtl" ? FadeInRight : FadeInLeft
  )
    .duration(260)
    .reduceMotion(ReduceMotion.System);

  const readyCount = ingredients.filter((_, index) => checked[index]).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top bar: exit, recipe name, voice, edit */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t("cook.exitLabel")}
          hitSlop={6}
          testID="cook-exit"
        >
          <Ionicons name="close" size={26} color={Colors.ink} />
        </Pressable>
        <Text variant="h3" style={styles.recipeTitle} numberOfLines={1}>
          {recipe.title}
        </Text>
        <Pressable
          onPress={toggleAutoRead}
          style={({ pressed }) => [
            styles.iconButton,
            autoRead && styles.iconButtonOn,
            pressed && styles.pressed,
          ]}
          accessibilityRole="switch"
          accessibilityState={{ checked: autoRead }}
          accessibilityLabel={t("cook.autoRead")}
          hitSlop={6}
          testID="cook-auto-read"
        >
          <Ionicons
            name={autoRead ? "volume-high" : "volume-mute-outline"}
            size={22}
            color={autoRead ? Colors.paper : Colors.ink}
          />
        </Pressable>
        <Pressable
          onPress={() => setEditorTab(onIntro ? "ingredients" : "steps")}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t("cook.editor.open")}
          hitSlop={6}
          testID="cook-edit-steps"
        >
          <Ionicons name="create-outline" size={23} color={Colors.ink} />
        </Pressable>
      </View>

      <OfflineBanner />

      {/* One segment per step; tap a segment to jump there. */}
      <View style={styles.segments} accessibilityRole="adjustable">
        {Array.from({ length: totalSteps }, (_, index) => (
          <Pressable
            key={index}
            onPress={() => goTo(index)}
            accessibilityRole="button"
            accessibilityLabel={t("cook.goToStep", { number: index + 1 })}
            accessibilityState={{ selected: index === stepIndex }} aria-current={index === stepIndex ? "step" : undefined}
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

      <GestureDetector gesture={swipe}>
        <View style={styles.flex}>
          {onIntro ? (
            /* Everything the recipe needs, before the first step */
            <ScrollView contentContainerStyle={styles.content} testID="cook-intro">
              <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.System)}>
                <Text variant="h1" style={styles.introTitle}>
                  {t("cook.intro.title")}
                </Text>
                <Text variant="bodyMedium" style={styles.introSubtitle}>
                  {ingredients.length
                    ? t("cook.intro.subtitle", {
                        count: ingredients.length,
                        steps: t("cook.intro.steps", { count: totalSteps }),
                      })
                    : t("cook.intro.none")}
                </Text>
                {ingredients.length ? (
                  <>
                    <View style={styles.readyRow}>
                      <View style={styles.readyTrack}>
                        <View
                          style={[
                            styles.readyFill,
                            { width: `${(readyCount / ingredients.length) * 100}%` },
                          ]}
                        />
                      </View>
                      <Text variant="caption" style={styles.readyText} testID="cook-intro-ready">
                        {t("cook.intro.ready", { done: readyCount, total: ingredients.length })}
                      </Text>
                    </View>
                    <View style={styles.introList} testID="cook-intro-ingredients">
                      {ingredients.map((_, index) => renderIngredient(index, "intro"))}
                    </View>
                    <View style={styles.hintRow}>
                      <Ionicons name="information-circle-outline" size={16} color={Colors.muted} />
                      <Text variant="caption" style={styles.hintText}>
                        {t("cook.intro.swapHint")}
                      </Text>
                    </View>
                  </>
                ) : null}
              </Animated.View>
            </ScrollView>
          ) : finished ? (
            /* Done: a photo of the dish */
            <ScrollView contentContainerStyle={[styles.content, styles.finishContent]} testID="cook-finished">
              <Animated.View
                entering={FadeIn.duration(300).reduceMotion(ReduceMotion.System)}
                style={styles.finishInner}
              >
                <View style={styles.finishBadge}>
                  <Ionicons name="restaurant-outline" size={36} color={Colors.onAccent} />
                </View>
                <Text variant="h1" style={styles.finishTitle}>
                  {t("cook.finished.title")}
                </Text>
                <Text variant="bodyLarge" style={styles.finishText}>
                  {t("cook.finished.text", { recipe: recipe.title })}
                </Text>
                {photoStatus === "saved" ? (
                  <View style={styles.savedRow} testID="cook-photo-saved">
                    <Ionicons name="checkmark-circle" size={22} color={Colors.success} />
                    <Text variant="bodyMedium" style={styles.savedText}>
                      {t("photo.saved")}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Button
                      label={t("cook.finished.photoNow")}
                      onPress={() => void takePhotoNow()}
                      isLoading={photoStatus === "uploading"}
                      style={styles.finishButton}
                      testID="cook-photo-now"
                    />
                    {photoStatus === "failed" ? (
                      <Text variant="bodySmall" style={styles.failedText}>
                        {t("photo.failed")}
                      </Text>
                    ) : null}
                    <Text variant="caption" style={styles.reminderText}>
                      {t("cook.finished.reminder")}
                    </Text>
                  </>
                )}
                <Button
                  label={t("cook.finished.done")}
                  variant="secondary"
                  onPress={() => router.back()}
                  style={styles.finishButton}
                  testID="cook-finished-done"
                />
                <Button
                  label={t("cook.finished.backToSteps")}
                  variant="ghost"
                  onPress={() => goTo(totalSteps - 1)}
                  style={styles.finishButton}
                  testID="cook-finished-back"
                />
              </Animated.View>
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.content} testID="cook-scroll">
              <Animated.View key={stepIndex} entering={entering}>
                {/* Step number, text and voice */}
                <View style={styles.stepHead}>
                  <Text style={styles.stepNumber} testID="cook-step-number">
                    {stepIndex + 1}
                  </Text>
                  <Text variant="bodyMedium" style={styles.stepOf}>
                    {t("cook.ofTotal", { total: totalSteps })}
                  </Text>
                  <View style={styles.flex} />
                  <PressableScale
                    onPress={toggleSpeaking}
                    style={[styles.speakButton, speaking && styles.speakButtonOn]}
                    accessibilityRole="button"
                    accessibilityLabel={speaking ? t("cook.stopReading") : t("cook.readAloud")}
                    testID="cook-read-aloud"
                  >
                    <Ionicons
                      name={speaking ? "stop" : "volume-high-outline"}
                      size={22}
                      color={speaking ? Colors.paper : Colors.accent}
                    />
                  </PressableScale>
                </View>
                <Text
                  autoDirection
                  style={styles.stepText}
                  accessibilityLiveRegion="polite"
                  testID="cook-step-text"
                >
                  {currentStep}
                </Text>

                {/* A timer only when the step mentions a time */}
                {stepTimes.length ? (
                  <View style={styles.timerRow}>
                    {stepTimes.map((time) => (
                      <PressableScale
                        key={time.seconds}
                        onPress={() => startTimer(time.seconds)}
                        accessibilityRole="button"
                        style={styles.timerChip}
                        testID={`cook-start-timer-${time.seconds}`}
                      >
                        <Ionicons name="timer-outline" size={20} color={Colors.onAccent} />
                        <Text variant="bodyMedium" style={styles.timerChipText}>
                          {t("cook.startTimer", { time: durationText(time.seconds, t) })}
                        </Text>
                      </PressableScale>
                    ))}
                  </View>
                ) : null}

                {/* The ingredients this step uses */}
                {stepIngredients.length ? (
                  <View style={styles.stepIngredients} testID="cook-step-ingredients">
                    <Text variant="bodySmall" style={styles.sectionLabel}>
                      {t("cook.forThisStep")}
                    </Text>
                    {stepIngredients.map((index) => renderIngredient(index, "step"))}
                  </View>
                ) : null}
              </Animated.View>

              <View style={styles.allRow}>
                {ingredients.length ? (
                  <Pressable
                    onPress={() => setShowAll((visible) => !visible)}
                    style={styles.allToggle}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showAll }}
                    testID="cook-all-ingredients"
                  >
                    <Text variant="bodyMedium" style={styles.allToggleText}>
                      {t("cook.allIngredients", { count: ingredients.length })}
                    </Text>
                    <Ionicons
                      name={showAll ? "chevron-up" : "chevron-down"}
                      size={20}
                      color={Colors.ink}
                    />
                  </Pressable>
                ) : (
                  <View style={styles.allToggle} />
                )}
                <Pressable
                  onPress={() => setEditorTab("ingredients")}
                  style={({ pressed }) => [styles.editLink, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={t("cook.editor.editIngredients")}
                  testID="cook-edit-ingredients"
                >
                  <Ionicons name="create-outline" size={18} color={Colors.accent} />
                  <Text variant="bodyMedium" style={styles.editLinkText}>
                    {t("cook.editor.edit")}
                  </Text>
                </Pressable>
              </View>
              {showAll && ingredients.length ? (
                <View style={styles.allList}>
                  {ingredients.map((_, index) => renderIngredient(index, "all"))}
                </View>
              ) : null}
            </ScrollView>
          )}
        </View>
      </GestureDetector>

      <TimerDock recipeId={recipe.id} alertFor={alertFor} />

      <StepsEditor
        visible={editorTab !== null}
        initialTab={editorTab ?? "steps"}
        steps={steps}
        ingredients={ingredients}
        ingredientSteps={recipe.ingredientSteps}
        focusStep={Math.max(stepIndex, 0)}
        onCancel={() => setEditorTab(null)}
        onSave={saveLists}
      />

      <IngredientSheet ingredient={infoFor} onClose={() => setInfoFor(null)} />

      {finished ? null : (
        <View style={styles.footer}>
          {onIntro ? (
            <Button
              label={t("cook.intro.start")}
              variant="primary"
              onPress={() => goTo(0)}
              style={styles.footerNextButton}
              testID="cook-start"
            />
          ) : (
            <>
              <Button
                label={t("cook.back")}
                variant="outline"
                onPress={() => goTo(stepIndex - 1)}
                style={styles.footerButton}
                testID="cook-back"
              />
              <Button
                label={isLastStep ? t("cook.finish") : t("cook.next")}
                variant="primary"
                onPress={() => (isLastStep ? finish() : goTo(stepIndex + 1))}
                style={styles.footerNextButton}
                testID="cook-next"
              />
            </>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
    paddingHorizontal: Typography.spacing.md,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
    justifyContent: "center",
    alignItems: "center",
    padding: Typography.spacing.lg,
  },
  mutedText: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
  },
  errorTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
    textAlign: "center",
  },
  errorSubtitle: {
    color: Colors.muted,
    textAlign: "center",
    marginBottom: Typography.spacing.lg,
  },
  pressed: {
    opacity: 0.75,
  },

  // Top bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.sm,
    paddingVertical: Typography.spacing.xs,
  },
  iconButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonOn: {
    backgroundColor: Colors.accent,
  },
  recipeTitle: {
    flex: 1,
    color: Colors.ink,
    textAlign: "center",
  },

  // Progress
  segments: {
    flexDirection: "row",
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
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },

  // Step
  stepHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Typography.spacing.sm,
  },
  stepNumber: {
    fontFamily: Typography.heading,
    fontWeight: "500",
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
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
  },
  timerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    justifyContent: "center",
  },
  timerChipText: {
    color: Colors.onAccent,
    fontWeight: "700",
  },

  flex: {
    flex: 1,
  },

  // Ingredients page
  introTitle: {
    color: Colors.ink,
  },
  introSubtitle: {
    color: Colors.muted,
    marginTop: Typography.spacing.xs,
  },
  readyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.md,
    marginBottom: Typography.spacing.sm,
  },
  readyTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    overflow: "hidden",
  },
  readyFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.accent,
  },
  readyText: {
    color: Colors.muted,
  },
  introList: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Typography.radius.md,
    paddingVertical: Typography.spacing.xs,
    paddingHorizontal: Typography.spacing.md,
  },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: Typography.spacing.sm,
  },
  hintText: {
    color: Colors.muted,
    flex: 1,
  },

  // Finished page
  finishContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  finishInner: {
    alignItems: "center",
    paddingVertical: Typography.spacing.lg,
  },
  finishBadge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Typography.spacing.lg,
  },
  finishTitle: {
    color: Colors.ink,
    textAlign: "center",
  },
  finishText: {
    color: Colors.muted,
    textAlign: "center",
    marginTop: Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
    maxWidth: 420,
  },
  finishButton: {
    alignSelf: "stretch",
    maxWidth: 420,
    width: "100%",
    marginTop: Typography.spacing.sm,
    alignItems: "center",
  },
  reminderText: {
    color: Colors.muted,
    textAlign: "center",
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.md,
  },
  failedText: {
    color: Colors.error,
    textAlign: "center",
    marginTop: Typography.spacing.xs,
  },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.xs,
    marginBottom: Typography.spacing.md,
  },
  savedText: {
    color: Colors.success,
    fontWeight: "600",
  },

  // Voice
  speakButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.accentSoft,
  },
  speakButtonOn: {
    backgroundColor: Colors.accent,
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
    fontWeight: "700",
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.xs,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.xs,
    minHeight: 48,
  },
  ingredientMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.md,
    minHeight: 48,
  },
  infoButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  infoPressed: {
    backgroundColor: Colors.accentSoft,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: Colors.muted,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.paper,
  },
  checkboxActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  checkmark: {
    color: Colors.onAccent,
    fontSize: 14,
    fontWeight: "700",
  },
  ingredientText: {
    color: Colors.ink,
    flex: 1,
  },
  ingredientChecked: {
    color: Colors.muted,
    textDecorationLine: "line-through",
  },
  allRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.sm,
  },
  editLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: Typography.minTap,
    justifyContent: "center",
    paddingHorizontal: Typography.spacing.sm,
    borderRadius: 8,
  },
  editLinkText: {
    color: Colors.accent,
    fontWeight: "700",
  },
  allToggle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.xs,
  },
  allToggleText: {
    color: Colors.ink,
    fontWeight: "600",
  },
  allList: {
    paddingHorizontal: Typography.spacing.md,
  },

  // Footer
  footer: {
    flexDirection: "row",
    gap: Typography.spacing.md,
    // Previous / Next stay a comfortable size on a computer instead of spanning the screen.
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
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
}));
