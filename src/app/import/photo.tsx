import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography } from '@/theme';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { ImportError, MAX_IMPORT_PAGES, importDraftStore, importService } from '@/features/import';
import { pickImagesFromLibrary, takePhotoWithCamera, type PickedMedia } from '@/features/media';
import { OfflineBanner } from '@/features/cooking';

type Stage = 'idle' | 'uploading' | 'reading';

export default function ImportPhotoScreen() {
  const router = useRouter();
  const { bookId } = useLocalSearchParams<{ bookId?: string }>();
  // Photos shared from another app arrive through the draft store.
  const [pages, setPages] = useState<PickedMedia[]>(() => importDraftStore.peekSharedPhotos());
  useEffect(() => importDraftStore.clearSharedPhotos(), []);
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const busy = stage !== 'idle';
  const remaining = MAX_IMPORT_PAGES - pages.length;

  const addPages = (added: PickedMedia[]) => {
    if (!added.length) return;
    setError(null);
    setPages((previous) => [...previous, ...added].slice(0, MAX_IMPORT_PAGES));
  };

  const choosePhotos = async () => {
    try {
      addPages(await pickImagesFromLibrary(remaining));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not open your photos.');
    }
  };

  const takePhoto = async () => {
    try {
      const photo = await takePhotoWithCamera();
      if (photo) addPages([photo]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not open the camera.');
    }
  };

  const movePage = (index: number, direction: -1 | 1) => {
    setPages((previous) => {
      const next = [...previous];
      const target = index + direction;
      if (target < 0 || target >= next.length) return previous;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const readRecipe = async () => {
    setError(null);
    setStage('uploading');
    setProgress(0);
    try {
      const { draft, method } = await importService.fromPhotos(pages, (nextStage, value) => {
        setStage(nextStage);
        setProgress(value);
      });
      importDraftStore.set({ draft: { ...draft, sourceType: 'photo' }, method, bookId });
      router.replace({ pathname: '/import/review', params: bookId ? { bookId } : {} });
    } catch (caught) {
      setError(caught instanceof ImportError || caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setStage('idle');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message="Offline — reading photos needs a connection." />
        <ImportHeader
          kicker="IMPORT FROM PHOTOS"
          title="Photograph the recipe"
          subtitle={`Add each page in order, up to ${MAX_IMPORT_PAGES}. Flat, bright, close-up photos read best. The photos are deleted once they’ve been read.`}
        />

        {pages.length > 0 ? (
          <View style={styles.pages} testID="import-pages">
            {pages.map((page, index) => (
              <View key={`${page.uri}-${index}`} style={styles.page}>
                <Image source={{ uri: page.uri }} style={styles.thumb} contentFit="cover" accessibilityLabel={`Page ${index + 1}`} />
                <Text variant="caption" style={styles.pageLabel}>
                  Page {index + 1}
                </Text>
                <View style={styles.pageActions}>
                  {pages.length > 1 ? (
                    <>
                      <PageAction label="↑" a11y={`Move page ${index + 1} earlier`} onPress={() => movePage(index, -1)} disabled={busy || index === 0} />
                      <PageAction label="↓" a11y={`Move page ${index + 1} later`} onPress={() => movePage(index, 1)} disabled={busy || index === pages.length - 1} />
                    </>
                  ) : null}
                  <PageAction
                    label="×"
                    a11y={`Remove page ${index + 1}`}
                    onPress={() => setPages((previous) => previous.filter((_, i) => i !== index))}
                    disabled={busy}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyGlyph}>📖</Text>
            <Text variant="bodySmall" style={styles.muted}>
              No pages yet.
            </Text>
          </View>
        )}

        {remaining > 0 ? (
          <View style={styles.addRow}>
            <Button label="Take photo" variant="outline" onPress={takePhoto} disabled={busy} style={styles.addButton} />
            <Button label="Choose photos" variant="outline" onPress={choosePhotos} disabled={busy} style={styles.addButton} />
          </View>
        ) : (
          <Text variant="caption" style={styles.muted}>
            That’s the most pages one recipe can have.
          </Text>
        )}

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
              {stage === 'uploading' ? `Uploading photos… ${Math.round(progress * 100)}%` : 'Reading the recipe… this can take a minute or two.'}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${stage === 'reading' ? 100 : Math.round(progress * 100)}%` }]} />
            </View>
          </View>
        ) : null}

        <Button
          label={pages.length > 1 ? `Read ${pages.length} pages` : 'Read recipe'}
          onPress={readRecipe}
          disabled={busy || pages.length === 0}
          isLoading={busy}
          style={styles.submit}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function PageAction({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.pageAction, disabled && styles.pageActionDisabled]}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
    >
      <Text style={styles.pageActionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.paper },
  container: { padding: Typography.spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  pages: { flexDirection: 'row', flexWrap: 'wrap', gap: Typography.spacing.md, marginBottom: Typography.spacing.md },
  page: { width: 132, alignItems: 'center' },
  thumb: { width: 132, height: 176, borderRadius: 8, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  pageLabel: { color: Colors.muted, marginTop: 4 },
  pageActions: { flexDirection: 'row', gap: 4, marginTop: 2 },
  pageAction: { minWidth: Typography.minTap, minHeight: Typography.minTap, alignItems: 'center', justifyContent: 'center' },
  pageActionDisabled: { opacity: 0.35 },
  pageActionText: { color: Colors.accent, fontSize: 20, fontWeight: '700' },
  empty: {
    alignItems: 'center',
    padding: Typography.spacing.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    borderRadius: 12,
    marginBottom: Typography.spacing.md,
  },
  emptyGlyph: { fontSize: 36, marginBottom: Typography.spacing.xs },
  muted: { color: Colors.muted },
  addRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Typography.spacing.sm },
  addButton: { flexGrow: 1 },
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
});
