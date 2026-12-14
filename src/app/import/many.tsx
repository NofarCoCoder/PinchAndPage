import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography, themedStyles, wash, glass } from '@/theme';
import { translateMessage } from '@/i18n';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { BookPicker } from '@/features/import/components/BookPicker';
import { BULK_IMPORTS_KEY } from '@/features/import/hooks/useBulkImports';
import { MAX_BULK_PHOTOS, bulkImportService } from '@/features/import';
import { pickImagesFromLibrary, type PickedMedia } from '@/features/media';
import { OfflineBanner } from '@/features/cooking';
import { useBooks } from '@/features/books';

/**
 * Many photos at once: each photo becomes one recipe. The photos are read on
 * the server in the background, so the person can leave the app; a progress
 * button on the Library shows how far along it is.
 */
export default function ImportManyScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ bookId?: string }>();
  const { books } = useBooks();
  const [bookId, setBookId] = useState<string | null>(params.bookId ?? null);
  const chosenBook = bookId ?? (books.length === 1 ? books[0].id : null);
  const [photos, setPhotos] = useState<PickedMedia[]>([]);
  const [prepared, setPrepared] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookError, setBookError] = useState<string>();
  const busy = prepared !== null;
  const remaining = MAX_BULK_PHOTOS - photos.length;

  const choose = async () => {
    try {
      const added = await pickImagesFromLibrary(remaining);
      if (added.length) {
        setError(null);
        setPhotos((previous) => [...previous, ...added].slice(0, MAX_BULK_PHOTOS));
      }
    } catch (caught) {
      setError(caught instanceof Error ? translateMessage(caught.message) : t('import.photo.openPhotosFailed'));
    }
  };

  const start = async () => {
    if (!chosenBook) {
      setBookError(t('bulk.chooseBook'));
      return;
    }
    setError(null);
    setPrepared(0);
    try {
      await bulkImportService.start(chosenBook, photos, (count) => setPrepared(count));
      await queryClient.invalidateQueries({ queryKey: BULK_IMPORTS_KEY });
      router.dismissTo('/');
    } catch (caught) {
      setError(caught instanceof Error ? translateMessage(caught.message) : t('import.genericError'));
      setPrepared(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message={t('import.photo.offline')} />
        <ImportHeader
          kicker={t('bulk.kicker')}
          title={t('bulk.title')}
          subtitle={t('bulk.subtitle', { count: MAX_BULK_PHOTOS })}
        />

        <View style={styles.howItWorks}>
          {[
            { icon: 'images-outline', text: t('bulk.howOne') },
            { icon: 'moon-outline', text: t('bulk.howBackground') },
            { icon: 'checkmark-done-outline', text: t('bulk.howReview') },
          ].map((item) => (
            <View key={item.icon} style={styles.howRow}>
              <Ionicons name={item.icon as React.ComponentProps<typeof Ionicons>['name']} size={18} color={Colors.accent} />
              <Text variant="bodySmall" style={styles.howText}>
                {item.text}
              </Text>
            </View>
          ))}
        </View>

        {photos.length ? (
          <View style={styles.grid} testID="bulk-photos">
            {photos.map((photo, index) => (
              <View key={`${photo.uri}-${index}`} style={styles.cell}>
                <Image source={{ uri: photo.uri }} style={styles.thumb} contentFit="cover" />
                {!busy ? (
                  <Pressable
                    onPress={() => setPhotos((previous) => previous.filter((_, i) => i !== index))}
                    style={styles.remove}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={t('import.photo.remove', { number: index + 1 })}
                  >
                    <Ionicons name="close" size={14} color={Colors.onAccent} />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        <Text variant="bodySmall" style={styles.count} testID="bulk-count">
          {t('bulk.chosen', { count: photos.length, max: MAX_BULK_PHOTOS })}
        </Text>
        {remaining > 0 && !busy ? (
          <Button label={t('bulk.choose')} variant="outline" onPress={choose} style={styles.choose} testID="bulk-choose" />
        ) : null}

        {photos.length ? (
          <BookPicker
            selectedBookId={chosenBook}
            onSelect={(id) => {
              setBookId(id);
              setBookError(undefined);
            }}
            error={bookError}
          />
        ) : null}

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite" testID="import-error">
            <Text variant="bodySmall" style={styles.errorText}>
              {error}
            </Text>
          </View>
        ) : null}

        {busy ? (
          <View style={styles.progressBlock} accessibilityLiveRegion="polite">
            <Text variant="bodySmall" style={styles.muted}>
              {t('bulk.preparing', { done: prepared, total: photos.length })}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(((prepared ?? 0) / Math.max(photos.length, 1)) * 100)}%` }]} />
            </View>
          </View>
        ) : null}

        <Button
          label={t('bulk.start', { count: photos.length })}
          onPress={start}
          disabled={busy || photos.length === 0}
          isLoading={busy}
          style={styles.submit}
          testID="bulk-start"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
  container: { padding: Typography.spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  howItWorks: {
    gap: Typography.spacing.sm,
    padding: Typography.spacing.md,
    borderRadius: 12,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    marginBottom: Typography.spacing.lg,
  },
  howRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Typography.spacing.sm },
  howText: { flex: 1, color: Colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Typography.spacing.sm },
  cell: { width: 72, height: 72 },
  thumb: { width: 72, height: 72, borderRadius: 8, backgroundColor: Colors.surface },
  remove: {
    position: 'absolute',
    top: 4,
    end: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(23,26,38,0.7)',
  },
  count: { color: Colors.muted, marginBottom: Typography.spacing.sm },
  choose: { marginBottom: Typography.spacing.lg },
  muted: { color: Colors.muted },
  errorBox: {
    backgroundColor: Colors.notice,
    borderColor: Colors.noticeBorder,
    borderWidth: 1,
    borderRadius: 8,
    padding: Typography.spacing.md,
    marginTop: Typography.spacing.md,
  },
  errorText: { color: Colors.noticeInk },
  progressBlock: { marginTop: Typography.spacing.md },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.surface, marginTop: Typography.spacing.xs, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: Colors.accent },
  submit: { marginTop: Typography.spacing.lg },
}));
