import React, { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { z } from 'zod';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Colors, Typography } from '@/theme';
import { Recipe, RecipeSchema } from '@/shared/types';
import { MediaImage, MediaPicker, isVideoUrl } from '@/features/media';

export type RecipeDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface RecipeFormValues {
  title: string;
  ingredients: string[];
  instructions: string;
  prepTime?: string;
  difficulty?: RecipeDifficulty;
  mediaUrls?: string[];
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
    .array(z.string().trim().min(1, 'Ingredient lines cannot be blank.'))
    .min(1, 'Add at least one ingredient.'),
  instructions: z.string().trim().min(1, 'Add the method steps.'),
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
  const [instructions, setInstructions] = useState(initial.instructions ?? '');
  const [prepTime, setPrepTime] = useState(initial.prepTime ?? '');
  const [difficulty, setDifficulty] = useState<RecipeDifficulty | null>(
    initial.difficulty ?? null
  );
  const [mediaUrls, setMediaUrls] = useState<string[]>(initial.mediaUrls ?? []);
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

  const addIngredient = () => setIngredientRows((previous) => [...previous, '']);

  const removeIngredient = (index: number) => {
    setIngredientRows((previous) => {
      if (previous.length === 1) return [''];
      return previous.filter((_, rowIndex) => rowIndex !== index);
    });
  };

  const handleSubmit = async () => {
    setError(null);

    const ingredients = ingredientRows.map((row) => row.trim()).filter(Boolean);
    const parsed = RecipeFormSchema.safeParse({
      title: title.trim(),
      ingredients,
      instructions: instructions.trim(),
      prepTime: prepTime.trim() || undefined,
      difficulty: difficulty ?? undefined,
    });

    if (!parsed.success) {
      const issues: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!issues[key]) issues[key] = issue.message;
      }
      setFieldErrors(issues);
      setError(issues.form ?? 'Please check the recipe details.');
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    const result = await onSubmit({
      ...parsed.data,
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
    });
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error.message || 'Could not save the recipe.');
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
      <View style={isScreen ? styles.screenCard : styles.modalCard}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Text variant="caption" style={styles.kicker}>
                {kicker ?? (mode === 'create' ? 'INSCRIBE NEW RECIPE' : 'REVISE RECIPE')}
              </Text>
              <Text variant="h2" style={styles.title}>
                {heading ?? (mode === 'create' ? 'Add a Recipe' : 'Edit This Recipe')}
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
              label="Recipe Title"
              placeholder="e.g., Mom's Beef Bourguignon"
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (fieldErrors.title) setFieldErrors((previous) => ({ ...previous, title: '' }));
              }}
              error={fieldErrors.title}
              style={styles.field}
            />
            {hint('title')}

            <TextField
              label="Preparation Time (optional)"
              placeholder="e.g., 45 minutes"
              value={prepTime}
              onChangeText={setPrepTime}
              style={styles.field}
            />
            {hint('prepTime')}

            <View style={styles.difficultyBlock}>
              <Text variant="bodySmall" style={styles.label}>
                Difficulty (optional)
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
                      accessibilityState={{ selected }}
                    >
                      <Text
                        variant="caption"
                        style={[
                          styles.difficultyText,
                          selected && styles.difficultyTextSelected,
                        ]}
                      >
                        {level}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.ingredientsHeader}>
              <Text variant="bodySmall" style={styles.label}>
                Ingredients
              </Text>
              <Pressable
                onPress={addIngredient}
                style={styles.addIngredientButton}
                accessibilityRole="button"
                accessibilityLabel="Add another ingredient line"
              >
                <Text variant="caption" style={styles.addIngredientText}>
                  + Add line
                </Text>
              </Pressable>
            </View>

            {ingredientRows.map((row, index) => (
              <View key={index} style={styles.ingredientRow}>
                <TextField
                  placeholder="2 lbs chuck beef, cubed"
                  value={row}
                  onChangeText={(text) => updateIngredient(index, text)}
                  style={styles.ingredientInput}
                />
                <Pressable
                  onPress={() => removeIngredient(index)}
                  style={styles.removeIngredientButton}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ingredient ${index + 1}`}
                >
                  <Text style={styles.removeIngredientGlyph}>×</Text>
                </Pressable>
              </View>
            ))}

            {hint('ingredients')}

            {fieldErrors.ingredients ? (
              <Text variant="caption" style={styles.fieldError}>
                {fieldErrors.ingredients}
              </Text>
            ) : null}

            <TextField
              label="Instructions"
              placeholder={'One step per line, e.g.\nPat the beef dry.\nBrown it in a hot Dutch oven.'}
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
                      accessibilityLabel="Remove attachment"
                    >
                      <Text style={styles.removeMediaGlyph}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <MediaPicker
              folder={`recipe-media/${bookId}`}
              label={mediaUrls.length > 0 ? 'Add more photos or video' : 'Attach photos or video'}
              onUploaded={(url) => setMediaUrls((previous) => [...previous, url])}
            />

            <View style={styles.actions}>
              <Button
                label="Cancel"
                variant="outline"
                onPress={onClose}
                disabled={isSubmitting}
                style={styles.cancelButton}
              />
              <Button
                label={submitLabel ?? (mode === 'create' ? 'Save Recipe' : 'Save Changes')}
                variant="primary"
                onPress={handleSubmit}
                isLoading={isSubmitting}
                disabled={isSubmitting}
                style={styles.submitButton}
              />
            </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.65)',
    justifyContent: 'center',
    padding: Typography.spacing.md,
  },
  screen: {
    flex: 1,
  },
  screenCard: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: Typography.spacing.lg,
    paddingTop: Typography.spacing.md,
  },
  fieldHint: {
    color: Colors.noticeInk,
    backgroundColor: Colors.notice,
    borderRadius: 6,
    paddingHorizontal: Typography.spacing.sm,
    paddingVertical: 4,
    marginTop: -Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  modalCard: {
    backgroundColor: Colors.paper,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Typography.spacing.lg,
    maxHeight: '92%',
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  kicker: {
    color: Colors.accent,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  field: {
    marginBottom: Typography.spacing.md,
  },
  label: {
    color: Colors.ink,
    fontWeight: '500',
    marginBottom: 4,
  },
  instructionsInput: {
    height: 130,
    textAlignVertical: 'top',
  },
  difficultyBlock: {
    marginBottom: Typography.spacing.md,
  },
  difficultyRow: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
  },
  difficultyButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: Colors.paper,
  },
  difficultySelected: {
    borderColor: Colors.accent,
    backgroundColor: '#FEE2E2',
  },
  difficultyText: {
    color: Colors.muted,
    fontWeight: '600',
  },
  difficultyTextSelected: {
    color: Colors.accent,
  },
  ingredientsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  addIngredientButton: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  addIngredientText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.sm,
  },
  ingredientInput: {
    flex: 1,
    marginBottom: Typography.spacing.xs,
  },
  removeIngredientButton: {
    width: Typography.minTap,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeIngredientGlyph: {
    color: Colors.muted,
    fontSize: 22,
    lineHeight: 24,
  },
  fieldError: {
    color: Colors.error,
    marginBottom: Typography.spacing.sm,
  },
  mediaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.sm,
  },
  mediaTile: {
    width: 72,
    height: 72,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  videoTile: {
    flex: 1,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoGlyph: {
    color: Colors.paper,
    fontSize: 22,
  },
  removeMediaButton: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(28, 25, 23, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeMediaGlyph: {
    color: Colors.paper,
    fontSize: 14,
    lineHeight: 16,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 8,
    padding: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  errorBannerText: {
    color: Colors.error,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Typography.spacing.md,
    marginTop: Typography.spacing.sm,
    paddingBottom: Typography.spacing.sm,
  },
  cancelButton: {
    minWidth: 100,
    borderColor: Colors.border,
  },
  submitButton: {
    minWidth: 150,
  },
});
