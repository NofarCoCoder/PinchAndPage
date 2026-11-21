import React, { useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography } from '@/theme';
import { MEDIA_LIMITS, formatFileSize } from '../constants';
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
  label = 'Photos & video',
}: MediaPickerProps) {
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
        label: picked.kind === 'image' ? 'Preparing photo...' : 'Preparing video...',
      });
      const url = await prepareAndUpload(picked, folder, (progress) =>
        setStatus({ phase: 'uploading', progress })
      );
      onUploaded(url, picked.kind);
      setStatus(null);
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    }
  };

  const percent = status?.phase === 'uploading' ? Math.round(status.progress * 100) : 0;

  return (
    <View style={styles.container}>
      <Text variant="bodySmall" style={styles.label}>
        {label}
      </Text>

      <View style={styles.buttonRow}>
        <Button
          label="Photo library"
          variant="outline"
          onPress={() => runPicker(pickImageFromLibrary, 'Opening library...')}
          disabled={busy}
          style={styles.pickerButton}
          textStyle={styles.pickerButtonText}
          accessibilityLabel="Choose a photo from your library"
          testID="media-pick-photo"
        />
        {canUseCamera ? (
          <Button
            label="Take photo"
            variant="outline"
            onPress={() => runPicker(takePhotoWithCamera, 'Opening camera...')}
            disabled={busy}
            style={styles.pickerButton}
            textStyle={styles.pickerButtonText}
            accessibilityLabel="Take a photo with the camera"
          />
        ) : null}
      </View>

      {allowVideo ? (
        <View style={[styles.buttonRow, styles.secondRow]}>
          <Button
            label="Video library"
            variant="outline"
            onPress={() => runPicker(pickVideoFromLibrary, 'Opening library...')}
            disabled={busy}
            style={styles.pickerButton}
            textStyle={styles.pickerButtonText}
            accessibilityLabel="Choose a video from your library"
          />
          {canUseCamera ? (
            <Button
              label="Record video"
              variant="outline"
              onPress={() => runPicker(recordVideoWithCamera, 'Opening camera...')}
              disabled={busy}
              style={styles.pickerButton}
              textStyle={styles.pickerButtonText}
              accessibilityLabel="Record a video with the camera"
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
                Uploading… {percent}%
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
          ? `Photos are resized before upload. Videos can be up to ${Math.round(
              MEDIA_LIMITS.videoMaxDurationMs / 60000
            )} minutes and ${formatFileSize(MEDIA_LIMITS.videoMaxBytes)}.`
          : 'Photos are resized before upload.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
});
