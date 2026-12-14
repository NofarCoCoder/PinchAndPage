import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Colors, Typography, themedStyles, wash } from '@/theme';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { ImportError, importDraftStore, importService } from '@/features/import';
import { OfflineBanner } from '@/features/cooking';
import { translateMessage } from '@/i18n';

/** Paste a whole recipe; it comes back split into title, ingredients and steps for review. */
export default function ImportTextScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ bookId?: string; sourceUrl?: string }>();
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canPaste, setCanPaste] = useState(false);

  // Offer a paste button when something is on the clipboard (only checks that text exists).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Clipboard.hasStringAsync()
      .then(setCanPaste)
      .catch(() => setCanPaste(false));
  }, []);

  const pasteFromClipboard = async () => {
    try {
      const copied = await Clipboard.getStringAsync();
      if (copied.trim()) {
        setText(copied);
        setError(null);
      } else {
        setError(t('import.text.clipboardEmpty'));
      }
    } catch {
      setError(t('import.link.clipboardFailed'));
    }
  };

  const split = async () => {
    setError(null);
    setIsImporting(true);
    try {
      const { draft, method } = await importService.fromText(text);
      importDraftStore.set({
        draft: params.sourceUrl ? { ...draft, sourceType: 'link', sourceUrl: params.sourceUrl } : draft,
        method,
        bookId: params.bookId,
      });
      router.replace({ pathname: '/import/review', params: params.bookId ? { bookId: params.bookId } : {} });
    } catch (caught) {
      setError(translateMessage(caught instanceof ImportError ? caught.message : t('import.genericError')));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <OfflineBanner message={t('import.text.offline')} />
        <ImportHeader kicker={t('import.text.kicker')} title={t('import.text.title')} subtitle={t('import.text.subtitle')} />

        {canPaste && !text ? (
          <Button label={t('import.text.paste')} variant="outline" onPress={pasteFromClipboard} style={styles.pasteButton} />
        ) : null}

        <TextField
          label={t('import.text.label')}
          placeholder={t('import.text.placeholder')}
          value={text}
          onChangeText={(value) => {
            setText(value);
            if (error) setError(null);
          }}
          multiline
          inputStyle={styles.textArea}
          testID="import-text-input"
        />

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite" testID="import-error">
            <Text variant="bodySmall" style={styles.errorText}>
              {error}
            </Text>
          </View>
        ) : null}

        {isImporting ? (
          <View style={styles.progress} accessibilityLiveRegion="polite">
            <ActivityIndicator color={Colors.accent} />
            <Text variant="bodySmall" style={styles.progressText}>
              {t('import.text.reading')}
            </Text>
          </View>
        ) : null}

        <Button
          label={t('import.text.submit')}
          onPress={split}
          disabled={isImporting || !text.trim()}
          isLoading={isImporting}
          style={styles.submit}
          testID="import-text-submit"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
  container: { padding: Typography.spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  pasteButton: { alignSelf: 'flex-start', marginBottom: Typography.spacing.md },
  textArea: { minHeight: 260, textAlignVertical: 'top' },
  errorBox: {
    backgroundColor: Colors.notice,
    borderColor: Colors.noticeBorder,
    borderWidth: 1,
    borderRadius: 8,
    padding: Typography.spacing.md,
    marginVertical: Typography.spacing.sm,
  },
  errorText: { color: Colors.noticeInk },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginVertical: Typography.spacing.md,
  },
  progressText: { color: Colors.muted, flex: 1 },
  submit: { marginTop: Typography.spacing.md },
}));
