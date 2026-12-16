import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/ui/Text';
import { Colors } from '@/theme';
import { styles } from './ReviewBanner.styles';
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
