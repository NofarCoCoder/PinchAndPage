import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { Colors, Typography, themedStyles } from '@/theme';

/**
 * Shown on a recipe that was read from a photo in bulk and not checked yet:
 * "Looks right" clears it; editing the recipe clears it too.
 */
export function ReviewBanner({ onConfirm, onEdit }: { onConfirm: () => Promise<unknown>; onEdit: () => void }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  return (
    <View style={styles.banner} testID="review-banner" accessibilityLiveRegion="polite">
      <Ionicons name="reader-outline" size={20} color={Colors.noticeInk} />
      <View style={styles.text}>
        <Text variant="bodySmall" style={styles.title}>
          {t('review.title')}
        </Text>
        <Text variant="caption" style={styles.body}>
          {t('review.body')}
        </Text>
        <View style={styles.actions}>
          <Pressable
            onPress={async () => {
              setSaving(true);
              await onConfirm();
              setSaving(false);
            }}
            disabled={saving}
            style={({ pressed }) => [styles.primary, (pressed || saving) && styles.pressed]}
            accessibilityRole="button"
            testID="review-confirm"
          >
            <Text variant="bodySmall" style={styles.primaryText}>
              {t('review.confirm')}
            </Text>
          </Pressable>
          <Pressable onPress={onEdit} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]} accessibilityRole="button">
            <Text variant="bodySmall" style={styles.secondaryText}>
              {t('review.fix')}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  banner: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    padding: Typography.spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
    backgroundColor: Colors.notice,
    marginBottom: Typography.spacing.md,
  },
  text: { flex: 1 },
  title: { color: Colors.noticeInk, fontWeight: '700' },
  body: { color: Colors.noticeInk, marginTop: 2 },
  actions: { flexDirection: 'row', gap: Typography.spacing.sm, marginTop: Typography.spacing.sm },
  primary: {
    minHeight: 36,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: Colors.accentDeep,
  },
  primaryText: { color: Colors.onDeep, fontWeight: '700' },
  secondary: {
    minHeight: 36,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 18,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.noticeInk,
  },
  secondaryText: { color: Colors.noticeInk, fontWeight: '600' },
  pressed: { opacity: 0.7 },
}));
