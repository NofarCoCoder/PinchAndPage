import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography, themedStyles, glass } from '@/theme';
import { inputDirectionStyle, useLayoutDirection } from '@/i18n';
import { splitInstructions } from '../utils/instructions';
import { IngredientStepChip, IngredientStepChoices } from './IngredientStepChip';
import { INGREDIENT_MAX_LENGTH } from '@/shared/types';
import { LengthCount } from '@/features/recipes/components/LengthCount';

export type EditorTab = 'steps' | 'ingredients';

export interface RecipeLists {
  steps: string[];
  ingredients: string[];
  /** The step each ingredient is listed in (see Recipe.ingredientSteps), in ingredient order. */
  ingredientSteps?: (number | null)[];
}

export interface StepsEditorProps extends RecipeLists {
  visible: boolean;
  /** Which list opens first. */
  initialTab: EditorTab;
  /** The step to put the cursor in when the steps list opens. */
  focusStep: number;
  onCancel: () => void;
  /** Saves what changed; resolves with an error message, or null when saved. */
  onSave: (changes: Partial<RecipeLists>) => Promise<string | null>;
}

/**
 * Lets the person fix the recipe's steps and ingredients when the app split or
 * read them wrong: change the words, reorder, add or delete lines. A new line
 * inside a box splits it in two. Times and ingredient names in the steps drive
 * the timers and the "For this step" list, so fixing the words fixes those too.
 */
export function StepsEditor({ visible, ...props }: StepsEditorProps) {
  if (!visible) return null;
  return <EditorSheet {...props} />;
}

/** One entry per line, trimmed, empty lines dropped. */
function toLines(items: string[]): string[] {
  return items
    .join('\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function sameList<T>(a: T[], b: T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

/** Ingredient rows as saved: a line break makes two ingredients, both in the row's step. */
function ingredientLines(drafts: string[], rowSteps: (number | null)[]) {
  const lines: { text: string; step: number | null }[] = [];
  drafts.forEach((draft, index) => {
    for (const line of draft.split('\n')) {
      const text = line.trim();
      if (text) lines.push({ text, step: rowSteps[index] ?? null });
    }
  });
  return lines;
}

function EditorSheet({
  steps,
  ingredients,
  ingredientSteps,
  initialTab,
  focusStep,
  onCancel,
  onSave,
}: Omit<StepsEditorProps, 'visible'>) {
  const { t } = useTranslation();
  const direction = useLayoutDirection();
  const [tab, setTab] = useState<EditorTab>(initialTab);
  const [stepDrafts, setStepDrafts] = useState<string[]>(() => (steps.length ? [...steps] : ['']));
  const [ingredientDrafts, setIngredientDrafts] = useState<string[]>(() => (ingredients.length ? [...ingredients] : ['']));
  // The step chosen for each ingredient row, moved along with the row.
  const [rowSteps, setRowSteps] = useState<(number | null)[]>(() =>
    (ingredients.length ? ingredients : ['']).map((_, index) => ingredientSteps?.[index] ?? null)
  );
  const [stepPickerRow, setStepPickerRow] = useState<number | null>(null);
  const currentSteps = splitInstructions(toLines(stepDrafts).join('\n'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSteps = tab === 'steps';
  const drafts = isSteps ? stepDrafts : ingredientDrafts;
  const setDrafts = isSteps ? setStepDrafts : setIngredientDrafts;

  const change = (index: number, text: string) => setDrafts((current) => current.map((item, i) => (i === index ? text : item)));
  const swap = <T,>(current: T[], index: number, by: -1 | 1): T[] => {
    const target = index + by;
    if (target < 0 || target >= current.length) return current;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  };
  const move = (index: number, by: -1 | 1) => {
    setDrafts((current) => swap(current, index, by));
    if (!isSteps) setRowSteps((current) => swap(current, index, by));
    setStepPickerRow(null);
  };
  const remove = (index: number) => {
    setDrafts((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : ['']));
    if (!isSteps) setRowSteps((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : [null]));
    setStepPickerRow(null);
  };
  const joinWithNext = (index: number) =>
    setDrafts((current) =>
      index >= current.length - 1
        ? current
        : [...current.slice(0, index), `${current[index].trim()} ${current[index + 1].trim()}`.trim(), ...current.slice(index + 2)]
    );
  const add = () => {
    setDrafts((current) => [...current, '']);
    if (!isSteps) setRowSteps((current) => [...current, null]);
  };

  const save = async () => {
    // A line break inside a box makes two entries, the same way the recipe stores them.
    const nextSteps = splitInstructions(toLines(stepDrafts).join('\n'));
    const lines = ingredientLines(ingredientDrafts, rowSteps);
    const nextIngredients = lines.map((line) => line.text);
    const nextIngredientSteps = lines.map((line) => line.step);
    const tooLong = nextIngredients.findIndex((line) => line.length > INGREDIENT_MAX_LENGTH);
    if (tooLong >= 0) {
      setTab('ingredients');
      setError(t('cook.editor.ingredientTooLong', { number: tooLong + 1, max: INGREDIENT_MAX_LENGTH }));
      return;
    }
    if (!nextSteps.length) {
      setTab('steps');
      setError(t('cook.editor.empty'));
      return;
    }
    const changes: Partial<RecipeLists> = {};
    if (!sameList(nextSteps, steps)) changes.steps = nextSteps;
    if (!sameList(nextIngredients, ingredients)) changes.ingredients = nextIngredients;
    const before = ingredients.map((_, index) => ingredientSteps?.[index] ?? null);
    if (changes.ingredients || !sameList(nextIngredientSteps, before)) {
      changes.ingredients = nextIngredients;
      changes.ingredientSteps = nextIngredientSteps;
    }
    if (!changes.steps && !changes.ingredients) {
      onCancel();
      return;
    }
    setSaving(true);
    setError(null);
    const failure = await onSave(changes);
    setSaving(false);
    if (failure) setError(failure);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <SafeAreaView style={[styles.sheet, { direction }]} testID="steps-editor">
        <View style={styles.header}>
          <Button label={t('common.cancel')} variant="ghost" onPress={onCancel} testID="steps-editor-cancel" />
          <Text variant="h3" style={styles.title} accessibilityRole="header">
            {t('cook.editor.title')}
          </Text>
          <Button label={t('cook.editor.save')} variant="primary" onPress={save} isLoading={saving} testID="steps-editor-save" />
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {(['steps', 'ingredients'] as const).map((key) => {
            const selected = key === tab;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  setTab(key);
                  setError(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected }} aria-checked={selected}
                style={[styles.tab, selected && styles.tabSelected]}
                testID={`steps-editor-tab-${key}`}
              >
                <Text variant="bodyMedium" style={[styles.tabText, selected && styles.tabTextSelected]}>
                  {key === 'steps'
                    ? t('cook.editor.stepsTab', { count: toLines(stepDrafts).length })
                    : t('cook.editor.ingredientsTab', { count: toLines(ingredientDrafts).length })}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="bodySmall" style={styles.hint}>
            {isSteps ? t('cook.editor.hint') : t('cook.editor.ingredientsHint')}
          </Text>
          {error ? (
            <Text variant="bodySmall" style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          {drafts.map((item, index) => {
            const tools = (
              <View style={styles.tools}>
                <Tool label={t('cook.editor.moveUp')} glyph="↑" onPress={() => move(index, -1)} disabled={index === 0} />
                <Tool label={t('cook.editor.moveDown')} glyph="↓" onPress={() => move(index, 1)} disabled={index === drafts.length - 1} />
                {isSteps ? (
                  <Tool
                    label={t('cook.editor.joinNext')}
                    text={t('cook.editor.join')}
                    onPress={() => joinWithNext(index)}
                    disabled={index === drafts.length - 1}
                    testID={`steps-editor-join-${index}`}
                  />
                ) : null}
                <Tool
                  label={isSteps ? t('cook.editor.delete') : t('cook.editor.deleteIngredient')}
                  glyph="×"
                  danger
                  onPress={() => remove(index)}
                  testID={`${isSteps ? 'steps' : 'ingredients'}-editor-delete-${index}`}
                />
              </View>
            );
            const input = (
              <TextInput
                value={item}
                onChangeText={(text) => change(index, text)}
                multiline
                autoFocus={isSteps && tab === initialTab && index === focusStep}
                placeholder={isSteps ? t('cook.editor.placeholder') : t('cook.editor.ingredientPlaceholder')}
                placeholderTextColor={Colors.muted}
                style={[styles.input, inputDirectionStyle(direction, item), !isSteps && styles.inputCompact]}
                accessibilityLabel={
                  isSteps ? t('cook.stepLabel', { number: index + 1 }) : t('cook.editor.ingredientLabel', { number: index + 1 })
                }
                testID={`${isSteps ? 'steps' : 'ingredients'}-editor-input-${index}`}
              />
            );
            // Steps: number and tools above a roomy text box. Ingredients: one compact row.
            return isSteps ? (
              <View key={`steps-${index}`} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.stepNumber}>{index + 1}</Text>
                  {tools}
                </View>
                {input}
              </View>
            ) : (
              <View key={`ingredients-${index}`} style={[styles.card, styles.cardCompact]}>
                <View style={styles.cardRow}>
                  {currentSteps.length > 1 ? (
                    <IngredientStepChip
                      ingredient={item}
                      steps={currentSteps}
                      chosen={rowSteps[index] ?? null}
                      open={stepPickerRow === index}
                      onToggle={() => setStepPickerRow(stepPickerRow === index ? null : index)}
                      testID={`ingredients-editor-step-${index}`}
                    />
                  ) : null}
                  {input}
                  {tools}
                </View>
                <LengthCount text={item} max={INGREDIENT_MAX_LENGTH} testID={`ingredients-editor-length-${index}`} />
                {stepPickerRow === index ? (
                  <IngredientStepChoices
                    ingredient={item}
                    steps={currentSteps}
                    chosen={rowSteps[index] ?? null}
                    onChoose={(step) => {
                      setRowSteps((current) => current.map((value, i) => (i === index ? step : value)));
                      setStepPickerRow(null);
                    }}
                    testID={`ingredients-editor-step-${index}`}
                  />
                ) : null}
              </View>
            );
          })}

          <Pressable
            onPress={add}
            accessibilityRole="button"
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
            testID={isSteps ? 'steps-editor-add' : 'ingredients-editor-add'}
          >
            <Text variant="bodyMedium" style={styles.addText}>
              {`+ ${isSteps ? t('cook.editor.add') : t('cook.editor.addIngredient')}`}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Tool({
  label,
  glyph,
  text,
  danger,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  glyph?: string;
  text?: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={4}
      style={({ pressed }) => [styles.tool, text ? styles.toolWide : null, disabled && styles.toolDisabled, pressed && styles.pressed]}
      testID={testID}
    >
      <Text variant="bodyMedium" style={[styles.toolText, danger && styles.toolDanger]}>
        {text ?? glyph}
      </Text>
    </Pressable>
  );
}

const styles = themedStyles((Colors) => ({
  sheet: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
    paddingVertical: Typography.spacing.sm,
  },
  title: {
    color: Colors.ink,
    flexShrink: 1,
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: Typography.spacing.md,
    padding: 3,
    borderRadius: 10,
    backgroundColor: Colors.buttonSecondary,
  },
  tab: {
    flex: 1,
    minHeight: Typography.minTap,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  tabSelected: {
    backgroundColor: Colors.ink,
  },
  tabText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  tabTextSelected: {
    color: Colors.onAccent,
  },
  content: {
    padding: Typography.spacing.md,
    gap: Typography.spacing.md,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  hint: {
    color: Colors.muted,
  },
  error: {
    color: Colors.error,
  },
  card: {
    borderRadius: 16,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Typography.spacing.md,
    gap: Typography.spacing.sm,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  cardCompact: {
    paddingVertical: Typography.spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepNumber: {
    fontFamily: Typography.heading,
    fontWeight: '700',
    fontSize: 28,
    lineHeight: 32,
    color: Colors.accent,
  },
  tools: {
    flexDirection: 'row',
    gap: Typography.spacing.xs,
  },
  tool: {
    minWidth: Typography.minTap,
    minHeight: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.buttonSecondary,
  },
  toolWide: {
    paddingHorizontal: Typography.spacing.md,
  },
  toolDisabled: {
    opacity: 0.35,
  },
  toolText: {
    color: Colors.ink,
    fontWeight: '700',
  },
  toolDanger: {
    color: Colors.error,
  },
  input: {
    minHeight: 72,
    fontFamily: Typography.body,
    fontSize: Typography.sizes.bodyLarge,
    lineHeight: 26,
    color: Colors.ink,
    textAlignVertical: 'top',
    padding: 0,
  },
  inputCompact: {
    flex: 1,
    minHeight: 0,
  },
  addButton: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
}));
