import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Colors, Typography, themedStyles, wash } from '@/theme';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { findSharedUrl, looksLikeLink } from '@/features/import/utils/sharedUrl';
import { ImportError, importDraftStore, importService } from '@/features/import';
import { OfflineBanner } from '@/features/cooking';
import { useTranslation } from 'react-i18next';
import { translateMessage } from '@/i18n';
import { shareTokenFrom } from '@/features/share';

/** Errors after which typing the recipe in is the sensible next step. */
const OFFER_MANUAL = new Set([
  'no_structured_recipe',
  'not_a_recipe',
  'ai_not_configured',
  'not_a_page',
  'fetch_failed',
  'tiktok_unreadable',
  'tiktok_no_recipe',
]);
/** TikTok errors after which importing the saved video is the best next step. */
const OFFER_VIDEO = new Set(['tiktok_unreadable', 'tiktok_no_recipe']);

export default function ImportLinkScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ url?: string; bookId?: string }>();
  const [url, setUrl] = useState(params.url ?? '');
  const { t } = useTranslation();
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
      // A Pinch & Page link someone shared opens their cookbook or recipe, ready to add.
      const shareToken = shareTokenFrom(value);
      if (shareToken) {
        router.replace(`/share/${shareToken}` as never);
        return;
      }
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
        setError(caught instanceof ImportError ? caught : new ImportError('internal', t('import.genericError')));
      } finally {
        setIsImporting(false);
      }
    },
    [params.bookId, router, t]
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
        setError(new ImportError('invalid_url', t('import.link.noLinkInClipboard')));
      }
    } catch {
      setError(new ImportError('invalid_url', t('import.link.clipboardFailed')));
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

  const pasteTextInstead = () => {
    router.replace({
      pathname: '/import/text',
      params: { ...(params.bookId ? { bookId: params.bookId } : {}), ...(url.trim() ? { sourceUrl: url.trim() } : {}) },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <OfflineBanner message={t('import.link.offline')} />
        <ImportHeader
          kicker={t('import.link.kicker')}
          title={t('import.link.title')}
          subtitle={t('import.link.subtitle')}
        />

        <TextField
          label={t('import.link.label')}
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
            label={t('import.link.paste')}
            variant="ghost"
            onPress={pasteFromClipboard}
            style={styles.pasteButton}
          />
        ) : null}

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite" testID="import-error">
            <Text variant="bodySmall" style={styles.errorText}>
              {translateMessage(error.message)}
            </Text>
            {OFFER_MANUAL.has(error.code) ? (
              <View style={styles.errorActions}>
                {OFFER_VIDEO.has(error.code) ? (
                  <Button
                    label={t('import.link.videoInstead')}
                    variant="primary"
                    onPress={() =>
                      router.replace({ pathname: '/import/video', params: params.bookId ? { bookId: params.bookId } : {} })
                    }
                    style={styles.inlineButton}
                    testID="import-video-instead"
                  />
                ) : null}
                <Button
                  label={t('import.link.pasteInstead')}
                  variant={OFFER_VIDEO.has(error.code) ? 'outline' : 'primary'}
                  onPress={pasteTextInstead}
                  style={styles.inlineButton}
                  testID="import-paste-instead"
                />
                <Button label={t('import.link.typeInstead')} variant="outline" onPress={typeInstead} style={styles.inlineButton} />
              </View>
            ) : null}
          </View>
        ) : null}

        {isImporting ? (
          <View style={styles.progress} accessibilityLiveRegion="polite">
            <ActivityIndicator color={Colors.accent} />
            <Text variant="bodySmall" style={styles.progressText}>
              {t('import.link.reading')}
            </Text>
          </View>
        ) : null}

        <Button
          label={t('import.link.submit')}
          onPress={() => runImport(url)}
          disabled={isImporting || !url.trim()}
          isLoading={isImporting}
          style={styles.submit}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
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
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', gap: Typography.spacing.sm },
  inlineButton: { alignSelf: 'flex-start', marginTop: Typography.spacing.sm },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginVertical: Typography.spacing.md,
  },
  progressText: { color: Colors.muted, flex: 1 },
  submit: { marginTop: Typography.spacing.md },
}));
