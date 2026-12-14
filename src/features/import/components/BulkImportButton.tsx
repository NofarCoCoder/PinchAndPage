import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { Colors, Typography, themedStyles, glass } from '@/theme';
import { useBooks } from '@/features/books';
import { tapFeedback } from '@/lib/haptics';
import { useBulkImports } from '../hooks/useBulkImports';
import { bulkUploads, handledCount, type BatchProgress } from '../services/bulkImport';

/**
 * One button per bulk photo import, on the Library. It fills from start to end
 * as the photos are read on the server (the app doesn't need to be open), and
 * turns into "N recipes added" when done: tap to open the cookbook, × to hide.
 */
export function BulkImportButtons() {
  const { batches, dismiss } = useBulkImports();
  if (!batches.length) return null;
  return (
    <View style={styles.stack}>
      {batches.map((batch) => (
        <BulkImportButton key={batch.batchId} batch={batch} onDismiss={() => dismiss(batch.batchId)} />
      ))}
    </View>
  );
}

function BulkImportButton({ batch, onDismiss }: { batch: BatchProgress; onDismiss: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { books } = useBooks();
  const book = books.find((item) => item.id === batch.bookId);
  const finished = Boolean(batch.finishedAt);
  const handled = handledCount(batch);
  const upload = bulkUploads.get(batch.batchId);
  const sending = !finished && handled === 0 && upload !== undefined && upload.sent < upload.total;
  const fraction = finished ? 1 : sending ? upload.sent / upload.total / 10 : 0.1 + (handled / batch.total) * 0.9;
  const skipped = batch.notRecipe + batch.failed;

  const title = finished
    ? t('bulk.doneTitle', { count: batch.done })
    : sending
      ? t('bulk.sendingTitle', { sent: upload.sent, total: upload.total })
      : t('bulk.readingTitle', { done: handled, total: batch.total });
  const subtitle = finished
    ? [book ? t('bulk.inBook', { title: book.title }) : null, skipped ? t('bulk.skipped', { count: skipped }) : null]
        .filter(Boolean)
        .join(' · ')
    : t('bulk.leaveApp');

  return (
    <View style={[styles.button, finished && styles.buttonDone]} testID={`bulk-import-${finished ? 'done' : 'running'}`}>
      {/* The fill: the button itself shows how far along it is. */}
      {!finished ? <View pointerEvents="none" style={[styles.fill, { width: `${Math.round(fraction * 100)}%` }]} /> : null}
      <Pressable
        onPress={() => {
          tapFeedback();
          router.push(`/books/${batch.bookId}`);
          if (finished) onDismiss();
        }}
        style={styles.body}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${subtitle}`}
        accessibilityValue={finished ? undefined : { min: 0, max: batch.total, now: handled }}
        testID="bulk-import-open"
      >
        <View style={[styles.icon, finished && styles.iconDone]}>
          <Ionicons name={finished ? 'checkmark' : sending ? 'cloud-upload-outline' : 'reader-outline'} size={20} color={finished ? Colors.accentDeep : Colors.ivory} />
        </View>
        <View style={styles.text}>
          <Text variant="bodyMedium" style={[styles.title, finished && styles.titleDone]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" style={[styles.subtitle, finished && styles.subtitleDone]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {!finished ? (
          <Text style={styles.count} testID="bulk-import-count">
            {Math.round(fraction * 100)}%
          </Text>
        ) : null}
      </Pressable>
      {finished ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={8}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel={t('bulk.dismiss')}
          testID="bulk-import-dismiss"
        >
          <Ionicons name="close" size={18} color={Colors.ivory} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  stack: {
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.accentDeep,
    ...glass(Colors),
    overflow: 'hidden',
  },
  buttonDone: {
    backgroundColor: Colors.accentDeep,
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    backgroundColor: Colors.accentSoft,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    paddingVertical: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.accentDeep,
  },
  iconDone: {
    backgroundColor: Colors.success,
  },
  text: {
    flex: 1,
  },
  title: {
    color: Colors.ink,
    fontWeight: '700',
  },
  titleDone: {
    color: Colors.ivory,
  },
  subtitle: {
    color: Colors.muted,
    marginTop: 2,
  },
  subtitleDone: {
    color: Colors.ivory,
    opacity: 0.85,
  },
  count: {
    fontFamily: Typography.heading,
    fontSize: 16,
    color: Colors.accent,
  },
  close: {
    paddingHorizontal: Typography.spacing.md,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
}));
