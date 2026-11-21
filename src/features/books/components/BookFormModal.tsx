import React, { useState } from 'react';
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
import { Book, BookSchema } from '@/shared/types';
import { MediaImage, MediaPicker } from '@/features/media';

export interface BookFormValues {
  title: string;
  description?: string;
  coverImageUrl?: string;
}

export interface BookFormModalProps {
  visible: boolean;
  mode?: 'create' | 'edit';
  initialBook?: Book | null;
  onClose: () => void;
  onSubmit: (values: BookFormValues) => Promise<{ error: Error | null }>;
}

export const BookFormSchema = BookSchema.pick({
  title: true,
  description: true,
  coverImageUrl: true,
}).extend({
  title: z
    .string()
    .trim()
    .min(1, 'Give this cookbook a title.')
    .max(100, 'Keep the title under 100 characters.'),
  description: z.string().trim().max(500, 'Keep the description under 500 characters.').optional(),
});

export function BookFormModal({ visible, onClose, ...formProps }: BookFormModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      {visible ? <BookForm onClose={onClose} {...formProps} /> : null}
    </Modal>
  );
}

function BookForm({
  mode = 'create',
  initialBook,
  onClose,
  onSubmit,
}: Omit<BookFormModalProps, 'visible'>) {
  const [title, setTitle] = useState(initialBook?.title ?? '');
  const [description, setDescription] = useState(initialBook?.description ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(initialBook?.coverImageUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setTitleError(undefined);

    const parsed = BookFormSchema.safeParse({
      title: title.trim(),
      description: description.trim() || undefined,
      coverImageUrl: coverImageUrl || undefined,
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const message = issue?.message ?? 'Please check the cookbook details.';
      if (issue?.path[0] === 'title') {
        setTitleError(message);
      } else {
        setError(message);
      }
      return;
    }

    setIsSubmitting(true);
    const result = await onSubmit(parsed.data);
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error.message || 'Could not save the cookbook.');
      return;
    }

    onClose();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.overlay}
    >
      <View style={styles.modalCard}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Text variant="caption" style={styles.kicker}>
                {mode === 'create' ? 'NEW ARCHIVAL VOLUME' : 'EDIT ARCHIVAL VOLUME'}
              </Text>
              <Text variant="h2" style={styles.title}>
                {mode === 'create' ? 'Bind a New Cookbook' : 'Revise This Cookbook'}
              </Text>
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Text variant="bodySmall" style={styles.errorBannerText}>
                  {error}
                </Text>
              </View>
            ) : null}

            <TextField
              label="Cookbook Title"
              placeholder="e.g., Sunday Suppers, Grandma's Desserts"
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (titleError) setTitleError(undefined);
              }}
              error={titleError}
              style={styles.field}
            />

            <TextField
              label="Description (optional)"
              placeholder="Cherished family recipes passed down through generations."
              value={description}
              onChangeText={setDescription}
              multiline
              style={styles.field}
            />

            {coverImageUrl ? (
              <View style={styles.coverRow}>
                <MediaImage
                  url={coverImageUrl}
                  style={styles.coverPreview}
                  contentFit="cover"
                  accessibilityLabel="Cookbook cover preview"
                />
                <Pressable
                  onPress={() => setCoverImageUrl('')}
                  style={styles.removeCoverButton}
                  accessibilityRole="button"
                  accessibilityLabel="Remove cover image"
                >
                  <Text variant="caption" style={styles.removeCoverText}>
                    Remove cover
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <MediaPicker
              folder="covers"
              allowVideo={false}
              label={coverImageUrl ? 'Replace cover image' : 'Add a cover image'}
              onUploaded={(url) => setCoverImageUrl(url)}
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
                label={mode === 'create' ? 'Create Book' : 'Save Changes'}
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
    backgroundColor: 'rgba(28, 25, 23, 0.6)',
    justifyContent: 'center',
    padding: Typography.spacing.md,
  },
  modalCard: {
    backgroundColor: Colors.paper,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Typography.spacing.lg,
    maxHeight: '90%',
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.lg,
  },
  kicker: {
    color: Colors.accent,
    letterSpacing: 1.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  field: {
    marginBottom: Typography.spacing.md,
  },
  coverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    marginBottom: Typography.spacing.sm,
  },
  coverPreview: {
    width: 64,
    height: 84,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  removeCoverButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  removeCoverText: {
    color: Colors.error,
    fontWeight: '600',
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
  },
  cancelButton: {
    minWidth: 100,
    borderColor: Colors.border,
  },
  submitButton: {
    minWidth: 140,
  },
});
