import React, { useState } from 'react';
import { View, ActivityIndicator, Platform } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography, themedStyles } from '@/theme';
import { MEDIA_LIMITS, formatFileSize } from '../constants';
import { useTranslation } from 'react-i18next';
import { translateMessage } from '@/i18n';
import {
  pickImageFromLibrary,
  pickVideoFromLibrary,
  prepareAndUpload,
  recordVideoWithCamera,
  takePhotoWithCamera,
  type PickedMedia,
} from '../services/mediaService';

export interface MediaPickerProps {
  /** Storage location: `covers` or `recipe-media/<subpath>`. */
  folder: string;
  onUploaded: (url: string, kind: 'image' | 'video') => void;
  allowVideo?: boolean;
  label?: string;
}

type Status =
  | { phase: 'opening'; label: string }
  | { phase: 'preparing'; label: string }
  | { phase: 'uploading'; progress: number };

export function MediaPicker({
  folder,
  onUploaded,
  allowVideo = true,
  label,
}: MediaPickerProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = status !== null;
  // Browsers have no camera-capture flow through the picker; the library covers it.
  const canUseCamera = Platform.OS !== 'web';

  const runPicker = async (picker: () => Promise<PickedMedia | null>, openingLabel: string) => {
    setError(null);
    try {
      setStatus({ phase: 'opening', label: openingLabel });
      const picked = await picker();
      if (!picked) {
        setStatus(null);
        return;
      }

      setStatus({
        phase: 'preparing',
        label: picked.kind === 'image' ? t('media.preparingPhoto') : t('media.preparingVideo'),
      });
      const url = await prepareAndUpload(picked, folder, (progress) =>
        setStatus({ phase: 'uploading', progress })
      );
      onUploaded(url, picked.kind);
      setStatus(null);
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? translateMessage(err.message) : t('media.uploadFailed'));
    }
  };

  const percent = status?.phase === 'uploading' ? Math.round(status.progress * 100) : 0;

  return (
    <View style={styles.container}>
      <Text variant="bodySmall" style={styles.label}>
        {label ?? t('media.label')}
      </Text>

      <View style={styles.buttonRow}>
        <Button
          label={t('media.photoLibrary')}
          variant="outline"
          onPress={() => runPicker(pickImageFromLibrary, t('media.openingLibrary'))}
          disabled={busy}
          style={styles.pickerButton}
          textStyle={styles.pickerButtonText}
          accessibilityLabel={t('media.photoLibraryLabel')}
          testID="media-pick-photo"
        />
        {canUseCamera ? (
          <Button
            label={t('media.takePhoto')}
            variant="outline"
            onPress={() => runPicker(takePhotoWithCamera, t('media.openingCamera'))}
            disabled={busy}
            style={styles.pickerButton}
            textStyle={styles.pickerButtonText}
            accessibilityLabel={t('media.takePhotoLabel')}
          />
        ) : null}
      </View>

      {allowVideo ? (
        <View style={[styles.buttonRow, styles.secondRow]}>
          <Button
            label={t('media.videoLibrary')}
            variant="outline"
            onPress={() => runPicker(pickVideoFromLibrary, t('media.openingLibrary'))}
            disabled={busy}
            style={styles.pickerButton}
            textStyle={styles.pickerButtonText}
            accessibilityLabel={t('media.videoLibraryLabel')}
          />
          {canUseCamera ? (
            <Button
              label={t('media.recordVideo')}
              variant="outline"
              onPress={() => runPicker(recordVideoWithCamera, t('media.openingCamera'))}
              disabled={busy}
              style={styles.pickerButton}
              textStyle={styles.pickerButtonText}
              accessibilityLabel={t('media.recordVideoLabel')}
            />
          ) : null}
        </View>
      ) : null}

      {status ? (
        <View style={styles.statusBlock} accessibilityLiveRegion="polite">
          {status.phase === 'uploading' ? (
            <>
              <View
                style={styles.progressTrack}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: percent }}
              >
                <View style={[styles.progressFill, { width: `${percent}%` }]} />
              </View>
              <Text variant="caption" style={styles.statusText}>
                {t('media.uploading', { percent })}
              </Text>
            </>
          ) : (
            <View style={styles.statusRow}>
              <ActivityIndicator size="small" color={Colors.accent} />
              <Text variant="caption" style={styles.statusText}>
                {status.label}
              </Text>
            </View>
          )}
        </View>
      ) : null}

      {error ? (
        <Text variant="caption" style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <Text variant="caption" style={styles.hint}>
        {allowVideo
          ? t('media.hintVideo', {
              minutes: Math.round(MEDIA_LIMITS.videoMaxDurationMs / 60000),
              size: formatFileSize(MEDIA_LIMITS.videoMaxBytes),
            })
          : t('media.hintPhoto')}
      </Text>
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  container: {
    marginBottom: Typography.spacing.md,
  },
  label: {
    color: Colors.ink,
    fontWeight: '500',
    marginBottom: 6,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
  },
  secondRow: {
    marginTop: Typography.spacing.sm,
  },
  pickerButton: {
    flex: 1,
    paddingHorizontal: 8,
    minHeight: Typography.minTap,
  },
  pickerButtonText: {
    fontSize: 14,
  },
  statusBlock: {
    marginTop: Typography.spacing.sm,
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
  },
  statusText: {
    color: Colors.muted,
  },
  errorText: {
    color: Colors.error,
    marginTop: Typography.spacing.sm,
  },
  hint: {
    color: Colors.muted,
    marginTop: 6,
  },
}));
