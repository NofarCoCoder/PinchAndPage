import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Colors, Typography } from '@/theme';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { findSharedUrl, looksLikeLink } from '@/features/import/utils/sharedUrl';
import { ImportError, importDraftStore, importService } from '@/features/import';
import { OfflineBanner } from '@/features/cooking';

/** Errors after which typing the recipe in is the sensible next step. */
const OFFER_MANUAL = new Set(['no_structured_recipe', 'not_a_recipe', 'ai_not_configured', 'not_a_page', 'fetch_failed', 'tiktok_unreadable']);

export default function ImportLinkScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ url?: string; bookId?: string }>();
  const [url, setUrl] = useState(params.url ?? '');
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<ImportError | null>(null);
  const [canPaste, setCanPaste] = useState(false);
  const autoStarted = useRef(false);

  // Offer a paste button when something is on the clipboard. Only checks whether
  // text exists; the clipboard itself is read when the person taps the button.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Clipboard.hasStringAsync()
      .then(setCanPaste)
      .catch(() => setCanPaste(false));
  }, []);

  const runImport = useCallback(
    async (value: string) => {
      setError(null);
      setIsImporting(true);
      try {
        const link = findSharedUrl(null, value) ?? value.trim();
        const { draft, method } = await importService.fromLink(link);
        importDraftStore.set({
          draft: { ...draft, sourceType: 'link', sourceUrl: draft.sourceUrl ?? link },
          method,
          bookId: params.bookId,
        });
        router.replace({ pathname: '/import/review', params: params.bookId ? { bookId: params.bookId } : {} });
      } catch (caught) {
        setError(caught instanceof ImportError ? caught : new ImportError('internal', 'Something went wrong. Please try again.'));
      } finally {
        setIsImporting(false);
      }
    },
    [params.bookId, router]
  );

  // A link shared from another app starts importing straight away.
  useEffect(() => {
    if (params.url && !autoStarted.current) {
      autoStarted.current = true;
      void runImport(params.url);
    }
  }, [params.url, runImport]);

  const pasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      const found = looksLikeLink(text) ? text.trim() : findSharedUrl(null, text);
      if (found) {
        setUrl(found);
        setError(null);
      } else {
        setError(new ImportError('invalid_url', 'The copied text doesn’t contain a web link.'));
      }
    } catch {
      setError(new ImportError('invalid_url', 'Couldn’t read the clipboard. Long-press the box to paste instead.'));
    }
  };

  const typeInstead = () => {
    importDraftStore.set({
      draft: { title: '', ingredients: [], instructions: '', sourceType: 'link', sourceUrl: url.trim() || undefined },
      method: 'manual',
      bookId: params.bookId,
    });
    router.replace({ pathname: '/import/review', params: params.bookId ? { bookId: params.bookId } : {} });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <OfflineBanner message="Offline — importing a link needs a connection." />
        <ImportHeader
          kicker="IMPORT FROM A LINK"
          title="Paste a recipe link"
          subtitle="Works with most recipe websites and TikTok videos that have the recipe in the caption."
        />

        <TextField
          label="Recipe link"
          placeholder="https://"
          value={url}
          onChangeText={(text) => {
            setUrl(text);
            if (error) setError(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onSubmitEditing={() => url.trim() && runImport(url)}
          testID="import-link-input"
        />

        {canPaste && !url ? (
          <Button
            label="Paste copied link"
            variant="ghost"
            onPress={pasteFromClipboard}
            style={styles.pasteButton}
          />
        ) : null}

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite" testID="import-error">
            <Text variant="bodySmall" style={styles.errorText}>
              {error.message}
            </Text>
            {OFFER_MANUAL.has(error.code) ? (
              <Button label="Type it in instead" variant="outline" onPress={typeInstead} style={styles.inlineButton} />
            ) : null}
          </View>
        ) : null}

        {isImporting ? (
          <View style={styles.progress} accessibilityLiveRegion="polite">
            <ActivityIndicator color={Colors.accent} />
            <Text variant="bodySmall" style={styles.progressText}>
              Reading the recipe… this usually takes under a minute.
            </Text>
          </View>
        ) : null}

        <Button
          label="Import recipe"
          onPress={() => runImport(url)}
          disabled={isImporting || !url.trim()}
          isLoading={isImporting}
          style={styles.submit}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.paper },
  container: { padding: Typography.spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  pasteButton: { alignSelf: 'flex-start', marginBottom: Typography.spacing.sm },
  errorBox: {
    backgroundColor: Colors.notice,
    borderColor: Colors.noticeBorder,
    borderWidth: 1,
    borderRadius: 8,
    padding: Typography.spacing.md,
    marginVertical: Typography.spacing.sm,
  },
  errorText: { color: Colors.noticeInk },
  inlineButton: { alignSelf: 'flex-start', marginTop: Typography.spacing.sm },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginVertical: Typography.spacing.md,
  },
  progressText: { color: Colors.muted, flex: 1 },
  submit: { marginTop: Typography.spacing.md },
});
