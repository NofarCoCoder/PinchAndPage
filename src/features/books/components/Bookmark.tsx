import { Modal, Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Colors } from '@/theme';
import { BOOKMARK_COLORS, type Bookmark } from '@/shared/types';

import { styles } from './Bookmark.styles';
/**
 * A silk ribbon hanging from the top edge, with the swallow-tail notch of a real
 * bookmark. Used on the bookmarked page in the reader and on the shelf cover.
 */
export function BookmarkRibbon({ color, size = 'page', style }: { color: string; size?: 'page' | 'cover'; style?: object }) {
  const width = size === 'page' ? 18 : 12;
  const height = size === 'page' ? 64 : 34;
  return (
    <View pointerEvents="none" style={[styles.ribbon, { width, height }, style]} testID="bookmark-ribbon">
      <View style={[styles.ribbonBody, { backgroundColor: color, height: height - width / 2 }]} />
      {/* The notch: two triangles in the ribbon's color with the page showing between them. */}
      <View style={styles.tails}>
        <View style={[styles.tail, { borderTopColor: color, borderTopWidth: width / 2, borderRightWidth: width / 2 }]} />
        <View style={[styles.tail, { borderTopColor: color, borderTopWidth: width / 2, borderLeftWidth: width / 2 }]} />
      </View>
    </View>
  );
}

/**
 * What the reader's bookmark button opens: leave the ribbon on this page (or
 * move it here), pick its color, or take it out.
 */
export function BookmarkPanel({
  visible,
  bookmark,
  recipeId,
  onSave,
  onRemove,
  onClose,
}: {
  visible: boolean;
  bookmark?: Bookmark;
  /** The recipe on the page being read; null on the cover, contents and last page. */
  recipeId: string | null;
  onSave: (bookmark: Bookmark) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const here = !!bookmark && bookmark.recipeId === recipeId;
  const color = bookmark?.color ?? BOOKMARK_COLORS[0];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('bookmark.close')}>
        <Pressable style={styles.panel} onPress={() => undefined} testID="bookmark-panel">
          <Text variant="h3" style={styles.title}>
            {t('bookmark.title')}
          </Text>
          <Text variant="bodySmall" style={styles.hint}>
            {recipeId ? (here ? t('bookmark.isHere') : bookmark ? t('bookmark.elsewhere') : t('bookmark.none')) : t('bookmark.onlyRecipes')}
          </Text>

          <View style={styles.colors} accessibilityRole="radiogroup" accessibilityLabel={t('bookmark.color')}>
            {BOOKMARK_COLORS.map((choice) => {
              const selected = choice === color;
              return (
                <Pressable
                  key={choice}
                  disabled={!recipeId}
                  onPress={() => recipeId && onSave({ recipeId, color: choice })}
                  style={[styles.swatch, { backgroundColor: choice }, selected && styles.swatchSelected, !recipeId && styles.disabled]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  aria-checked={selected}
                  accessibilityLabel={t('bookmark.colorName', { index: BOOKMARK_COLORS.indexOf(choice) + 1 })}
                  testID={`bookmark-color-${choice}`}
                />
              );
            })}
          </View>

          {recipeId && !here ? (
            <Pressable
              onPress={() => onSave({ recipeId, color })}
              style={({ pressed }) => [styles.action, styles.primary, pressed && styles.pressed]}
              accessibilityRole="button"
              testID="bookmark-place"
            >
              <Ionicons name="bookmark" size={18} color={Colors.onAccent} />
              <Text variant="bodyMedium" style={styles.primaryText}>
                {bookmark ? t('bookmark.moveHere') : t('bookmark.placeHere')}
              </Text>
            </Pressable>
          ) : null}
          {bookmark ? (
            <Pressable
              onPress={onRemove}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
              accessibilityRole="button"
              testID="bookmark-remove"
            >
              <Ionicons name="bookmark-outline" size={18} color={Colors.error} />
              <Text variant="bodyMedium" style={styles.removeText}>
                {t('bookmark.remove')}
              </Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
