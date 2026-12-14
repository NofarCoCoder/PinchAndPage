import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Platform, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography, themedStyles } from '@/theme';
import { successFeedback } from '@/lib/haptics';
import { useTimers } from '../timers/timerStore';
import { addDishPhoto, type PhotoSource } from './addDishPhoto';
import { dueAtFor, photoReminderStore, usePhotoReminder } from './photoReminder';

/**
 * Mounted once at the root: when the photo reminder comes due, a card asks for
 * a photo of the finished dish, wherever in the app the person is.
 */
export function PhotoReminderHost() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const reminder = usePhotoReminder();
  const { timers } = useTimers();
  const [now, setNow] = useState(() => Date.now());
  const [status, setStatus] = useState<'idle' | 'uploading' | 'failed'>('idle');

  const due = reminder ? dueAtFor(reminder, timers) : null;

  // Check twice a minute while a reminder is waiting.
  useEffect(() => {
    if (!reminder) return;
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [reminder]);

  const visible = Boolean(reminder && due !== null && now >= due);

  const choose = async (source: PhotoSource) => {
    if (!reminder) return;
    try {
      const result = await addDishPhoto(reminder.recipeId, reminder.bookId, source, queryClient, () => setStatus('uploading'));
      if (result === 'saved') {
        successFeedback();
        setStatus('idle');
        photoReminderStore.clear();
      }
    } catch {
      setStatus('failed');
    }
  };

  if (!reminder) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => photoReminderStore.clear()}>
      <View style={styles.backdrop}>
        <View style={styles.card} testID="photo-reminder">
          <View style={styles.badge}>
            <Ionicons name="camera-outline" size={30} color={Colors.ivory} />
          </View>
          <Text variant="h2" style={styles.title}>
            {t('photo.title')}
          </Text>
          <Text variant="bodyMedium" style={styles.text}>
            {t('photo.text', { recipe: reminder.recipeTitle })}
          </Text>
          {status === 'uploading' ? (
            <View style={styles.uploading}>
              <ActivityIndicator color={Colors.accent} />
              <Text variant="bodySmall" style={styles.muted}>
                {t('photo.uploading')}
              </Text>
            </View>
          ) : (
            <>
              {status === 'failed' ? (
                <Text variant="bodySmall" style={styles.error}>
                  {t('photo.failed')}
                </Text>
              ) : null}
              {Platform.OS !== 'web' ? (
                <Button label={t('photo.camera')} onPress={() => void choose('camera')} style={styles.button} testID="photo-reminder-camera" />
              ) : null}
              <Button
                label={t('photo.library')}
                variant={Platform.OS === 'web' ? 'primary' : 'secondary'}
                onPress={() => void choose('library')}
                style={styles.button}
                testID="photo-reminder-library"
              />
              <Button label={t('photo.later')} variant="ghost" onPress={() => photoReminderStore.clear()} style={styles.button} testID="photo-reminder-later" />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = themedStyles((Colors, Shadows) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Typography.spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.paper,
    borderRadius: Typography.radius.lg,
    padding: Typography.spacing.lg,
    alignItems: 'center',
    boxShadow: Shadows.book,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Typography.spacing.md,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  text: {
    color: Colors.muted,
    textAlign: 'center',
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.lg,
  },
  button: {
    alignSelf: 'stretch',
    marginTop: Typography.spacing.sm,
  },
  uploading: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    alignItems: 'center',
    paddingVertical: Typography.spacing.md,
  },
  muted: {
    color: Colors.muted,
  },
  error: {
    color: Colors.error,
    textAlign: 'center',
  },
}));
