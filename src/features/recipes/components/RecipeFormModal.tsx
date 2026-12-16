import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { z } from 'zod';
import { DialogCard } from '@/components/ui/DialogCard';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { splitInstructions } from '@/features/cooking/utils/instructions';
import { IngredientStepChip, IngredientStepChoices } from '@/features/cooking/components/IngredientStepChip';
import { INGREDIENT_MAX_LENGTH, Recipe, RecipeSchema } from '@/shared/types';
import { MediaImage, MediaPicker, isVideoUrl } from '@/features/media';
import { useTranslation } from 'react-i18next';
import { translateMessage } from '@/i18n';
import { TAG_LIMITS, parseMinutes, timeTagFor } from '../tags/recipeTags';
import { TagPicker } from '../tags/TagPicker';
import { TimeField } from './TimeField';
import { LengthCount } from './LengthCount';

import { styles } from './RecipeFormModal.styles';
export type RecipeDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface RecipeFormValues {
  title: string;
  ingredients: string[];
  instructions: string;
  prepTime?: string;
  difficulty?: RecipeDifficulty;
  mediaUrls?: string[];
  tags?: string[];
  /** Step per ingredient (see Recipe.ingredientSteps). */
  ingredientSteps?: (number | null)[];
}

export type RecipeFieldName = 'title' | 'ingredients' | 'instructions' | 'prepTime';

export interface RecipeEditorProps {
  /** Book the recipe belongs to (also the storage subfolder for attached media). */
  bookId: string;
  mode?: 'create' | 'edit';
  initialRecipe?: Recipe | null;
  /** Prefill for a new recipe (for example an imported draft). Ignored when initialRecipe is set. */
  initialValues?: Partial<RecipeFormValues>;
  onClose: () => void;
  onSubmit: (values: RecipeFormValues) => Promise<{ error: Error | null }>;
  /** 'modal' (default) draws the dimmed overlay card; 'screen' fills its parent. */
  presentation?: 'modal' | 'screen';
  kicker?: string;
  heading?: string;
  submitLabel?: string;
  /** Rendered under the heading, e.g. a book picker. */
  headerSlot?: ReactNode;
  /** Gentle "please check" notes shown under specific fields. */
  fieldHints?: Partial<Record<RecipeFieldName, string>>;
  /** Call onClose after a successful save (default true). */
  closeOnSuccess?: boolean;
}

export interface RecipeFormModalProps extends Omit<RecipeEditorProps, 'presentation'> {
  visible: boolean;
}

export const RecipeFormSchema = RecipeSchema.pick({
  title: true,
  ingredients: true,
  instructions: true,
  prepTime: true,
  difficulty: true,
}).extend({
  title: z
    .string()
    .trim()
    .min(1, 'Give this recipe a title.')
    .max(100, 'Keep the title under 100 characters.'),
  ingredients: z
    .array(
      z
        .string()
        .trim()
        .min(1, 'Ingredient lines cannot be blank.')
        .max(INGREDIENT_MAX_LENGTH, 'Keep each ingredient under 80 characters.')
    )
    .min(1, 'Add at least one ingredient.'),
  instructions: z.string().trim().min(1, 'Add the method steps.'),
  tags: z
    .array(z.string().trim().min(1).max(TAG_LIMITS.maxLength, 'Keep each tag under 30 characters.'))
    .max(TAG_LIMITS.maxTags, 'Use at most 20 tags.')
    .default([]),
});

const DIFFICULTIES: RecipeDifficulty[] = ['Easy', 'Medium', 'Hard'];

export function RecipeFormModal({ visible, onClose, ...formProps }: RecipeFormModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      {visible ? <RecipeEditor onClose={onClose} {...formProps} /> : null}
    </Modal>
  );
}

export function RecipeEditor({
  bookId,
  mode = 'create',
  initialRecipe,
  initialValues,
  onClose,
  onSubmit,
  presentation = 'modal',
  kicker,
  heading,
  submitLabel,
  headerSlot,
  fieldHints,
  closeOnSuccess = true,
}: RecipeEditorProps) {
  const initial: Partial<RecipeFormValues> = initialRecipe ?? initialValues ?? {};
  const [title, setTitle] = useState(initial.title ?? '');
  const [ingredientRows, setIngredientRows] = useState<string[]>(
    initial.ingredients?.length ? [...initial.ingredients] : ['']
  );
  // The step chosen for each ingredient row; null = worked out from the step text.
  const [rowSteps, setRowSteps] = useState<(number | null)[]>(() =>
    (initial.ingredients?.length ? initial.ingredients : ['']).map((_, index) => initial.ingredientSteps?.[index] ?? null)
  );
  const [stepPickerRow, setStepPickerRow] = useState<number | null>(null);
  const [instructions, setInstructions] = useState(initial.instructions ?? '');
  const [prepTime, setPrepTime] = useState(initial.prepTime ?? '');
  const [difficulty, setDifficulty] = useState<RecipeDifficulty | null>(
    initial.difficulty ?? null
  );
  const [mediaUrls, setMediaUrls] = useState<string[]>(initial.mediaUrls ?? []);
  const [tags, setTags] = useState<string[]>(initial.tags ?? []);
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateIngredient = (index: number, value: string) => {
    setIngredientRows((previous) =>
      previous.map((row, rowIndex) => (rowIndex === index ? value : row))
    );
    if (fieldErrors.ingredients) {
      setFieldErrors((previous) => ({ ...previous, ingredients: '' }));
    }
  };

  const addIngredient = () => {
    setIngredientRows((previous) => [...previous, '']);
    setRowSteps((previous) => [...previous, null]);
  };

  const removeIngredient = (index: number) => {
    setIngredientRows((previous) => {
      if (previous.length === 1) return [''];
      return previous.filter((_, rowIndex) => rowIndex !== index);
    });
    setRowSteps((previous) => (previous.length === 1 ? [null] : previous.filter((_, rowIndex) => rowIndex !== index)));
    setStepPickerRow(null);
  };

  const steps = splitInstructions(instructions);
  const chooseStep = (index: number, step: number | null) => {
    setRowSteps((previous) => previous.map((value, rowIndex) => (rowIndex === index ? step : value)));
    setStepPickerRow(null);
  };

  const handleSubmit = async () => {
    setError(null);

    const kept = ingredientRows.map((row, index) => ({ text: row.trim(), step: rowSteps[index] ?? null })).filter((row) => row.text);
    const ingredients = kept.map((row) => row.text);
    const ingredientSteps = kept.map((row) => row.step);
    const parsed = RecipeFormSchema.safeParse({
      title: title.trim(),
      ingredients,
      instructions: instructions.trim(),
      prepTime: prepTime.trim() || undefined,
      difficulty: difficulty ?? undefined,
      tags,
    });

    if (!parsed.success) {
      const issues: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!issues[key]) issues[key] = translateMessage(issue.message);
      }
      setFieldErrors(issues);
      setError(issues.form ?? t('editor.checkDetails'));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    const result = await onSubmit({
      ...parsed.data,
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
      ingredientSteps,
    });
    setIsSubmitting(false);

    if (result.error) {
      setError(translateMessage(result.error.message) || t('editor.saveFailed'));
      return;
    }

    if (closeOnSuccess) onClose();
  };

  const isScreen = presentation === 'screen';
  const hint = (field: RecipeFieldName) =>
    fieldHints?.[field] ? (
      <Text variant="caption" style={styles.fieldHint} accessibilityRole="text">
        {fieldHints[field]}
      </Text>
    ) : null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={isScreen ? styles.screen : styles.overlay}
    >
      <DialogCard variant={isScreen ? 'page' : 'dialog'} testID="recipe-form-card">
            <View style={styles.header}>
              <Text variant="h2" style={styles.title}>
                {heading ?? (mode === 'create' ? t('editor.headingCreate') : t('editor.headingEdit'))}
              </Text>
            </View>

            {headerSlot}

            {error ? (
              <View style={styles.errorBanner}>
                <Text variant="bodySmall" style={styles.errorBannerText}>
                  {error}
                </Text>
              </View>
            ) : null}

            <TextField
              label={t('editor.titleLabel')}
              placeholder={t('editor.titlePlaceholder')}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (fieldErrors.title) setFieldErrors((previous) => ({ ...previous, title: '' }));
              }}
              error={fieldErrors.title}
              style={styles.field}
            />
            {hint('title')}

            <View style={styles.field}>
              <TimeField value={initial.prepTime} onChange={(time) => setPrepTime(time ?? '')} />
            </View>
            {hint('prepTime')}

            <View style={styles.difficultyBlock}>
              <Text variant="bodySmall" style={styles.label}>
                {t('editor.difficultyLabel')}
              </Text>
              <View style={styles.difficultyRow}>
                {DIFFICULTIES.map((level) => {
                  const selected = difficulty === level;
                  return (
                    <Pressable
                      key={level}
                      onPress={() => setDifficulty(selected ? null : level)}
                      style={[styles.difficultyButton, selected && styles.difficultySelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }} aria-checked={selected}
                    >
                      <Text
                        variant="caption"
                        style={[
                          styles.difficultyText,
                          selected && styles.difficultyTextSelected,
                        ]}
                      >
                        {t(`difficulty.${level}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <TagPicker
              tags={tags}
              onChange={setTags}
              suggestedTag={timeTagFor(parseMinutes(prepTime))}
              error={fieldErrors.tags}
            />

            <View style={styles.ingredientsHeader}>
              <Text variant="bodySmall" style={styles.label}>
                {t('editor.ingredientsLabel')}
              </Text>
              <Pressable
                onPress={addIngredient}
                style={styles.addIngredientButton}
                accessibilityRole="button"
                accessibilityLabel={t('editor.addLineLabel')}
              >
                <Text variant="caption" style={styles.addIngredientText}>
                  {t('editor.addLine')}
                </Text>
              </Pressable>
            </View>

            {steps.length > 1 ? (
              <Text variant="caption" style={styles.stepsHint}>
                {t('editor.stepsHint')}
              </Text>
            ) : null}
            {ingredientRows.map((row, index) => {
              const open = stepPickerRow === index;
              return (
                <View key={index}>
                  <View style={styles.ingredientRow}>
                    {steps.length > 1 ? (
                      <IngredientStepChip
                        ingredient={row}
                        steps={steps}
                        chosen={rowSteps[index] ?? null}
                        open={open}
                        onToggle={() => setStepPickerRow(open ? null : index)}
                        testID={`ingredient-step-${index}`}
                      />
                    ) : null}
                    <TextField
                      placeholder={t('editor.ingredientPlaceholder')}
                      value={row}
                      onChangeText={(text) => updateIngredient(index, text)}
                      style={styles.ingredientInput}
                    />
                    <Pressable
                      onPress={() => removeIngredient(index)}
                      style={styles.removeIngredientButton}
                      accessibilityRole="button"
                      accessibilityLabel={t('editor.removeIngredient', { number: index + 1 })}
                    >
                      <Text style={styles.removeIngredientGlyph}>×</Text>
                    </Pressable>
                  </View>
                  <LengthCount text={row} max={INGREDIENT_MAX_LENGTH} testID={`ingredient-length-${index}`} />
                  {open ? (
                    <IngredientStepChoices
                      ingredient={row}
                      steps={steps}
                      chosen={rowSteps[index] ?? null}
                      onChoose={(step) => chooseStep(index, step)}
                      testID={`ingredient-step-${index}`}
                    />
                  ) : null}
                </View>
              );
            })}

            {hint('ingredients')}

            {fieldErrors.ingredients ? (
              <Text variant="caption" style={styles.fieldError}>
                {fieldErrors.ingredients}
              </Text>
            ) : null}

            <TextField
              label={t('editor.instructionsLabel')}
              placeholder={t('editor.instructionsPlaceholder')}
              value={instructions}
              onChangeText={(text) => {
                setInstructions(text);
                if (fieldErrors.instructions) {
                  setFieldErrors((previous) => ({ ...previous, instructions: '' }));
                }
              }}
              error={fieldErrors.instructions}
              multiline
              style={styles.field}
              inputStyle={styles.instructionsInput}
            />
            {hint('instructions')}

            {mediaUrls.length > 0 ? (
              <View style={styles.mediaRow}>
                {mediaUrls.map((url) => (
                  <View key={url} style={styles.mediaTile}>
                    {isVideoUrl(url) ? (
                      <View style={styles.videoTile}>
                        <Text style={styles.videoGlyph}>▶</Text>
                      </View>
                    ) : (
                      <MediaImage url={url} style={styles.mediaImage} contentFit="cover" />
                    )}
                    <Pressable
                      onPress={() =>
                        setMediaUrls((previous) => previous.filter((item) => item !== url))
                      }
                      style={styles.removeMediaButton}
                      accessibilityRole="button"
                      accessibilityLabel={t('editor.removeAttachment')}
                    >
                      <Text style={styles.removeMediaGlyph}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <MediaPicker
              folder={`recipe-media/${bookId}`}
              label={mediaUrls.length > 0 ? t('editor.addMoreMedia') : t('editor.attachMedia')}
              onUploaded={(url) => setMediaUrls((previous) => [...previous, url])}
            />

            <View style={styles.actions}>
              <Button
                label={t('common.cancel')}
                variant="outline"
                onPress={onClose}
                disabled={isSubmitting}
                style={styles.cancelButton}
              />
              <Button
                label={submitLabel ?? (mode === 'create' ? t('editor.save') : t('common.saveChanges'))}
                variant="primary"
                onPress={handleSubmit}
                isLoading={isSubmitting}
                disabled={isSubmitting}
                style={styles.submitButton}
              />
            </View>
      </DialogCard>
    </KeyboardAvoidingView>
  );
}
