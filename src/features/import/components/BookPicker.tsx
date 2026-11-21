import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography } from '@/theme';
import { useBooks } from '@/features/books';

export interface BookPickerProps {
  selectedBookId: string | null;
  onSelect: (bookId: string) => void;
  error?: string;
}

const DEFAULT_BOOK_TITLE = 'My Recipes';

/** Lets the person choose which cookbook the new recipe goes into. */
export function BookPicker({ selectedBookId, onSelect, error }: BookPickerProps) {
  const { books, isLoading, createBook } = useBooks();
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const handleCreate = async () => {
    setIsCreating(true);
    setCreateError(null);
    const result = await createBook({ title: DEFAULT_BOOK_TITLE });
    setIsCreating(false);
    if (result.error || !result.data) {
      setCreateError(result.error?.message ?? 'Could not create the cookbook. Please try again.');
      return;
    }
    onSelect(result.data.id);
  };

  return (
    <View style={styles.block} testID="book-picker">
      <Text variant="bodySmall" style={styles.label}>
        Save to cookbook
      </Text>
      {isLoading ? (
        <ActivityIndicator color={Colors.accent} style={styles.loader} />
      ) : books.length === 0 ? (
        <View>
          <Text variant="bodySmall" style={styles.muted}>
            You don’t have a cookbook yet. We’ll make one called “{DEFAULT_BOOK_TITLE}”.
          </Text>
          <Button
            label="Create cookbook"
            variant="outline"
            onPress={handleCreate}
            isLoading={isCreating}
            disabled={isCreating}
            style={styles.createButton}
          />
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {books.map((book) => {
            const selected = book.id === selectedBookId;
            return (
              <Pressable
                key={book.id}
                onPress={() => onSelect(book.id)}
                style={[styles.chip, selected && styles.chipSelected]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Save to ${book.title}`}
                testID={`book-picker-${book.id}`}
              >
                <Text variant="bodySmall" style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {book.title}
                </Text>
              </Pressable>
            );
          })}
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

const styles = StyleSheet.create({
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
  chip: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipSelected: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipText: {
    color: Colors.ink,
  },
  chipTextSelected: {
    color: Colors.paper,
    fontWeight: '700',
  },
  error: {
    color: Colors.error,
    marginTop: Typography.spacing.xs,
  },
});
