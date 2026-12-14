import React from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Typography, themedStyles, glass } from '@/theme';
import { tapFeedback } from '@/lib/haptics';
import { stepForEachIngredient } from '../utils/stepIngredients';

export interface IngredientStepChipProps {
  ingredient: string;
  /** The recipe's steps as they are now (so numbers follow edits). */
  steps: string[];
  /** The step chosen for this ingredient: a number, 0 = not one step, null = from the text. */
  chosen: number | null;
  open: boolean;
  onToggle: () => void;
  testID: string;
}

/** "Step 2" next to an ingredient: the one step it is listed in while cooking. Tap to change. */
export function IngredientStepChip({ ingredient, steps, chosen, open, onToggle, testID }: IngredientStepChipProps) {
  const { t } = useTranslation();
  const info = stepForEachIngredient([ingredient], steps, [chosen])[0];
  const name = ingredient.trim() || t('editor.ingredientPlaceholder');
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onToggle();
      }}
      style={[styles.chip, info.chosen && styles.chipChosen, open && styles.chipOpen]}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={
        info.step > 0
          ? t('editor.stepChipLabel', { ingredient: name, number: info.step })
          : t('editor.stepChipNoneLabel', { ingredient: name })
      }
      testID={testID}
    >
      <Text variant="caption" style={[styles.chipText, info.chosen && styles.chipTextChosen]}>
        {info.step > 0 ? t('editor.stepChip', { number: info.step }) : t('editor.stepNone')}
      </Text>
    </Pressable>
  );
}

export interface IngredientStepChoicesProps {
  ingredient: string;
  steps: string[];
  chosen: number | null;
  onChoose: (step: number | null) => void;
  testID: string;
}

/** The choices under an open chip: from the text, each step, or not one step. */
export function IngredientStepChoices({ ingredient, steps, chosen, onChoose, testID }: IngredientStepChoicesProps) {
  const { t } = useTranslation();
  const auto = stepForEachIngredient([ingredient], steps)[0].step;
  const options: { key: string; value: number | null; label: string }[] = [
    { key: 'auto', value: null, label: auto > 0 ? t('editor.stepAutoValue', { number: auto }) : t('editor.stepAuto') },
    ...steps.map((_, index) => ({ key: `step-${index + 1}`, value: index + 1, label: t('editor.stepChip', { number: index + 1 }) })),
    { key: 'none', value: 0, label: t('editor.stepNotOne') },
  ];
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" testID={testID}>
      {options.map((option) => {
        const selected = chosen === option.value;
        return (
          <Pressable
            key={option.key}
            onPress={() => {
              tapFeedback();
              onChoose(option.value);
            }}
            style={[styles.option, selected && styles.optionSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected }} aria-checked={selected}
            testID={`${testID}-${option.key}`}
          >
            <Text variant="caption" style={[styles.optionText, selected && styles.optionTextSelected]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  chip: {
    minWidth: 58,
    minHeight: 36,
    paddingHorizontal: 8,
    borderRadius: Typography.radius.pill,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipChosen: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipOpen: {
    borderColor: Colors.accent,
    borderWidth: 2,
  },
  chipText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  chipTextChosen: {
    color: Colors.onAccent,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: Typography.spacing.sm,
    padding: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.accentSoft,
  },
  option: {
    minHeight: 36,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: Typography.radius.pill,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionSelected: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  optionText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  optionTextSelected: {
    color: Colors.onAccent,
  },
}));
