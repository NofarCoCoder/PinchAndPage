import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { z } from 'zod';
import { DialogCard } from '@/components/ui/DialogCard';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Colors } from '@/theme';
import {
  Book,
  BookSchema,
  COVER_FONTS,
  COVER_PHOTO_LAYOUTS,
  type CoverFont,
  type CoverPhotoLayout,
  type CoverStyle,
} from '@/shared/types';
import { MediaPicker } from '@/features/media';
import { tapFeedback } from '@/lib/haptics';
import { BookCover } from './BookCover';
import { COVER_SWATCHES, coverFontStyle, defaultClothFor } from '../utils/cover';
import { useTranslation } from 'react-i18next';
import { translateMessage } from '@/i18n';

import { styles } from './BookFormModal.styles';
export interface BookFormValues {
  title: string;
  description?: string;
  coverImageUrl?: string;
  coverStyle?: CoverStyle;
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
  coverStyle: true,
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
  // Start from the book's current look, so opening the designer changes nothing by itself.
  const [color, setColor] = useState(
    () => initialBook?.coverStyle?.color ?? (initialBook ? defaultClothFor(initialBook) : COVER_SWATCHES[0])
  );
  const [font, setFont] = useState<CoverFont>(initialBook?.coverStyle?.font ?? 'classic');
  const [photoLayout, setPhotoLayout] = useState<CoverPhotoLayout>(initialBook?.coverStyle?.photo ?? 'full');
  const [titleOnPhoto, setTitleOnPhoto] = useState(initialBook?.coverStyle?.titleOnPhoto ?? false);
  const [coverText, setCoverText] = useState(initialBook?.coverStyle?.text ?? '');
  const coverStyle: CoverStyle = {
    color,
    font,
    photo: photoLayout,
    titleOnPhoto,
    ...(coverText.trim() ? { text: coverText.trim() } : {}),
  };
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();
  const [titleError, setTitleError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setTitleError(undefined);

    const parsed = BookFormSchema.safeParse({
      title: title.trim(),
      description: description.trim() || undefined,
      coverImageUrl: coverImageUrl || undefined,
      coverStyle,
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const message = translateMessage(issue?.message) || t('bookForm.checkDetails');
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
      setError(translateMessage(result.error.message) || t('bookForm.saveFailed'));
      return;
    }

    onClose();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.overlay}
    >
      <DialogCard testID="book-form-card">
            <View style={styles.header}>
              <Text variant="h2" style={styles.title}>
                {mode === 'create' ? t('bookForm.titleCreate') : t('bookForm.titleEdit')}
              </Text>
            </View>

            {/* Live preview */}
            <View style={styles.preview}>
              <BookCover
                book={{
                  id: initialBook?.id ?? 'new',
                  title: title.trim() || t('bookForm.previewTitle'),
                  coverImageUrl: coverImageUrl || undefined,
                  coverStyle,
                }}
                style={styles.previewCover}
                testID="cover-preview"
              />
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Text variant="bodySmall" style={styles.errorBannerText}>
                  {error}
                </Text>
              </View>
            ) : null}

            <TextField
              label={t('bookForm.titleLabel')}
              placeholder={t('bookForm.titlePlaceholder')}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (titleError) setTitleError(undefined);
              }}
              error={titleError}
              style={styles.field}
            />

            <TextField
              label={t('bookForm.descriptionLabel')}
              placeholder={t('bookForm.descriptionPlaceholder')}
              value={description}
              onChangeText={setDescription}
              multiline
              style={styles.field}
            />

            {/* Cover designer */}
            <Text variant="h3" style={styles.sectionTitle} accessibilityRole="header">
              {t('bookForm.coverSection')}
            </Text>

            <View style={styles.photoRow}>
              <View style={styles.photoPicker}>
                <MediaPicker
                  folder="covers"
                  allowVideo={false}
                  label={coverImageUrl ? t('bookForm.replacePhoto') : t('bookForm.addPhoto')}
                  onUploaded={(url) => setCoverImageUrl(url)}
                />
              </View>
              {coverImageUrl ? (
                <Pressable
                  onPress={() => setCoverImageUrl('')}
                  style={styles.removeCoverButton}
                  accessibilityRole="button"
                  accessibilityLabel={t('bookForm.removeCoverLabel')}
                  testID="cover-remove-photo"
                >
                  <Text variant="caption" style={styles.removeCoverText}>
                    {t('bookForm.removePhoto')}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {coverImageUrl ? (
              <>
                <Text variant="bodySmall" style={styles.label}>
                  {t('bookForm.photoLayout')}
                </Text>
                <View style={styles.layoutRow} accessibilityRole="radiogroup">
                  {COVER_PHOTO_LAYOUTS.map((layout) => {
                    const selected = layout === photoLayout;
                    return (
                      <Pressable
                        key={layout}
                        onPress={() => {
                          tapFeedback();
                          setPhotoLayout(layout);
                        }}
                        style={[styles.layoutOption, selected && styles.optionSelected]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }} aria-checked={selected}
                        testID={`cover-layout-${layout}`}
                      >
                        <LayoutIcon layout={layout} selected={selected} />
                        <Text variant="caption" style={[styles.optionText, selected && styles.optionTextSelected]}>
                          {t(`bookForm.layout.${layout}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {photoLayout === 'full' ? (
                  <View style={styles.switchRow}>
                    <Text variant="bodyMedium" style={styles.switchLabel}>
                      {t('bookForm.titleOnPhoto')}
                    </Text>
                    <Switch
                      value={titleOnPhoto}
                      onValueChange={setTitleOnPhoto}
                      // iOS switch: green when on, white thumb.
                      trackColor={{ true: Colors.switchOn, false: Colors.surface }}
                      thumbColor="#FFFFFF"
                      {...({ activeThumbColor: '#FFFFFF' } as object)}
                      accessibilityLabel={t('bookForm.titleOnPhoto')}
                      testID="cover-title-on-photo"
                    />
                  </View>
                ) : null}
              </>
            ) : null}

            {coverImageUrl && photoLayout === 'full' ? null : (
              <>
                <Text variant="bodySmall" style={styles.label}>
                  {t('bookForm.colorLabel')}
                </Text>
                <View style={styles.swatches} accessibilityRole="radiogroup">
                  {COVER_SWATCHES.map((swatch, index) => {
                    const selected = swatch.toLowerCase() === color.toLowerCase();
                    return (
                      <Pressable
                        key={swatch}
                        onPress={() => {
                          tapFeedback();
                          setColor(swatch);
                        }}
                        style={[styles.swatchRing, selected && styles.swatchRingSelected]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }} aria-checked={selected}
                        accessibilityLabel={t('bookForm.colorOption', { number: index + 1 })}
                        testID={`cover-color-${index}`}
                      >
                        <View style={[styles.swatch, { backgroundColor: swatch }]} />
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {!coverImageUrl || photoLayout !== 'full' || titleOnPhoto ? (
              <>
                <Text variant="bodySmall" style={styles.label}>
                  {t('bookForm.fontLabel')}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fontRow}>
                  {COVER_FONTS.map((option) => {
                    const selected = option === font;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => {
                          tapFeedback();
                          setFont(option);
                        }}
                        style={[styles.fontOption, selected && styles.optionSelected]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }} aria-checked={selected}
                        accessibilityLabel={t(`bookForm.font.${option}`)}
                        testID={`cover-font-${option}`}
                      >
                        <Text style={[coverFontStyle(option, 22), styles.fontSample]}>{t('bookForm.fontSample')}</Text>
                        <Text variant="caption" style={[styles.optionText, selected && styles.optionTextSelected]}>
                          {t(`bookForm.font.${option}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <TextField
                  label={t('bookForm.coverTextLabel')}
                  placeholder={t('bookForm.coverTextPlaceholder')}
                  value={coverText}
                  onChangeText={setCoverText}
                  maxLength={60}
                  style={styles.field}
                  testID="cover-text-input"
                />
              </>
            ) : null}

            <View style={styles.actions}>
              <Button
                label={t('common.cancel')}
                variant="outline"
                onPress={onClose}
                disabled={isSubmitting}
                style={styles.cancelButton}
              />
              <Button
                label={mode === 'create' ? t('bookForm.create') : t('common.saveChanges')}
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

/** A tiny drawing of each photo placement. */
function LayoutIcon({ layout, selected }: { layout: CoverPhotoLayout; selected: boolean }) {
  const ink = selected ? Colors.accent : Colors.muted;
  return (
    <View style={[styles.layoutIcon, { borderColor: ink }]}>
      {layout === 'full' ? <View style={[StyleSheet.absoluteFill, { backgroundColor: ink, opacity: 0.35 }]} /> : null}
      {layout === 'top' ? <View style={[styles.layoutIconTop, { backgroundColor: ink }]} /> : null}
      {layout === 'framed' ? <View style={[styles.layoutIconWindow, { backgroundColor: ink }]} /> : null}
      {layout !== 'full' ? <Ionicons name="remove" size={14} color={ink} style={styles.layoutIconTitle} /> : null}
    </View>
  );
}
