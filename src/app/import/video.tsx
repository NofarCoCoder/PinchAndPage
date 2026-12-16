import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '@/theme';
import { ImportHeader } from '@/features/import/components/ImportHeader';
import { ImportError, importDraftStore, importService } from '@/features/import';
import { pickVideoFromLibrary, recordVideoWithCamera, type PickedMedia } from '@/features/media';
import { OfflineBanner } from '@/features/cooking';
import { translateMessage } from '@/i18n';

import { styles } from '@/styles/screens/import/video.styles';
type Stage = 'idle' | 'uploading' | 'reading';

/**
 * Import from a saved video (TikTok "Save video", a Reel, a screen recording):
 * the AI watches it and listens to it, then the recipe opens for review.
 */
export default function ImportVideoScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ bookId?: string }>();
  const { t } = useTranslation();
  const [video, setVideo] = useState<PickedMedia | null>(null);
  const [caption, setCaption] = useState('');
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const busy = stage !== 'idle';

  const choose = async (source: 'library' | 'camera') => {
    setError(null);
    try {
      const picked = source === 'library' ? await pickVideoFromLibrary() : await recordVideoWithCamera();
      if (picked) setVideo(picked);
    } catch (caught) {
      setError(caught instanceof Error ? translateMessage(caught.message) : t('import.video.openFailed'));
    }
  };

  const read = async () => {
    if (!video) return;
    setError(null);
    setStage('uploading');
    setProgress(0);
    try {
      const { draft, method } = await importService.fromVideo(video, caption, (nextStage, fraction) => {
        setStage(nextStage);
        setProgress(fraction);
      });
      importDraftStore.set({ draft, method, bookId: params.bookId });
      router.replace({ pathname: '/import/review', params: params.bookId ? { bookId: params.bookId } : {} });
    } catch (caught) {
      setError(translateMessage(caught instanceof ImportError ? caught.message : t('import.genericError')));
      setStage('idle');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <OfflineBanner message={t('import.video.offline')} />
        <ImportHeader kicker={t('import.video.kicker')} title={t('import.video.title')} subtitle={t('import.video.subtitle')} />

        {video ? (
          <View style={styles.picked} testID="import-video-picked">
            <Ionicons name="videocam" size={26} color={Colors.accent} />
            <View style={styles.pickedText}>
              <Text variant="bodyMedium" style={styles.pickedTitle}>
                {t('import.video.ready')}
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                {t('import.video.readyHint')}
              </Text>
            </View>
            <Pressable
              onPress={() => setVideo(null)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={t('import.video.remove')}
              hitSlop={6}
              style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
            >
              <Text variant="h3" style={styles.removeGlyph}>
                ×
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.sources}>
            <Pressable
              onPress={() => choose('library')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.source, pressed && styles.pressed]}
              testID="import-video-library"
            >
              <Ionicons name="film-outline" size={30} color={Colors.accent} />
              <Text variant="bodyMedium" style={styles.sourceText}>
                {t('import.video.fromLibrary')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => choose('camera')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.source, pressed && styles.pressed]}
              testID="import-video-camera"
            >
              <Ionicons name="videocam-outline" size={30} color={Colors.accent} />
              <Text variant="bodyMedium" style={styles.sourceText}>
                {t('import.video.record')}
              </Text>
            </Pressable>
          </View>
        )}

        <TextField
          label={t('import.video.captionLabel')}
          placeholder={t('import.video.captionPlaceholder')}
          value={caption}
          onChangeText={setCaption}
          multiline
          testID="import-video-caption"
        />

        <Text variant="bodySmall" style={styles.tip}>
          {t('import.video.tip')}
        </Text>

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite" testID="import-error">
            <Text variant="bodySmall" style={styles.errorText}>
              {error}
            </Text>
          </View>
        ) : null}

        {busy ? (
          <View style={styles.progress} accessibilityLiveRegion="polite">
            <ActivityIndicator color={Colors.accent} />
            <Text variant="bodySmall" style={styles.progressText}>
              {stage === 'uploading'
                ? t('import.video.uploading', { percent: Math.round(progress * 100) })
                : t('import.video.reading')}
            </Text>
          </View>
        ) : null}

        <Button
          label={t('import.video.submit')}
          onPress={read}
          disabled={!video || busy}
          isLoading={busy}
          style={styles.submit}
          testID="import-video-submit"
        />
      </ScrollView>
    </SafeAreaView>
  );
}
