import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Colors, Typography, themedStyles } from '@/theme';
import { useBooks } from '@/features/books';
import { useTranslation } from 'react-i18next';
import { translateMessage } from '@/i18n';

export interface BookPickerProps {
  selectedBookId: string | null;
  onSelect: (bookId: string) => void;
  error?: string;
}


/** Lets the person choose which cookbook the new recipe goes into. */
export function BookPicker({ selectedBookId, onSelect, error }: BookPickerProps) {
  const { books, isLoading, createBook } = useBooks();
  const [isCreating, setIsCreating] = useState(false);
  const { t } = useTranslation();
  const defaultTitle = t('import.book.defaultTitle');
  const [createError, setCreateError] = useState<string | null>(null);

  const handleCreate = async () => {
    setIsCreating(true);
    setCreateError(null);
    const result = await createBook({ title: defaultTitle });
    setIsCreating(false);
    if (result.error || !result.data) {
      setCreateError(translateMessage(result.error?.message) || t('import.book.createFailed'));
      return;
    }
    onSelect(result.data.id);
  };

  return (
    <View style={styles.block} testID="book-picker">
      <Text variant="bodySmall" style={styles.label}>
        {t('import.book.label')}
      </Text>
      {isLoading ? (
        <ActivityIndicator color={Colors.accent} style={styles.loader} />
      ) : books.length === 0 ? (
        <View>
          <Text variant="bodySmall" style={styles.muted}>
            {t('import.book.none', { title: defaultTitle })}
          </Text>
          <Button
            label={t('import.book.create')}
            variant="outline"
            onPress={handleCreate}
            isLoading={isCreating}
            disabled={isCreating}
            style={styles.createButton}
          />
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {books.map((book) => (
            <Chip
              key={book.id}
              label={book.title}
              selected={book.id === selectedBookId}
              onPress={() => onSelect(book.id)}
              accessibilityLabel={t('import.book.saveTo', { title: book.title })}
              testID={`book-picker-${book.id}`}
            />
          ))}
        </ScrollView>
      )}
      {error || createError ? (
        <Text variant="caption" style={styles.error}>
          {error || createError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  block: {
    marginBottom: Typography.spacing.md,
  },
  label: {
    color: Colors.ink,
    fontWeight: '500',
    marginBottom: Typography.spacing.xs,
  },
  loader: {
    alignSelf: 'flex-start',
  },
  muted: {
    color: Colors.muted,
  },
  createButton: {
    alignSelf: 'flex-start',
    marginTop: Typography.spacing.sm,
  },
  row: {
    gap: Typography.spacing.sm,
    paddingVertical: 2,
  },
  error: {
    color: Colors.error,
    marginTop: Typography.spacing.xs,
  },
}));
