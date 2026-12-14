import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Chip } from '@/components/ui/Chip';
import { Typography } from '@/theme';
import { isBuiltInTag, sortTags } from './recipeTags';

/** Built-in tags in the app's language; the person's own tags exactly as typed. */
export function tagLabel(t: TFunction, tag: string): string {
  return isBuiltInTag(tag) ? t(`tags.items.${tag}`) : tag;
}

export interface TagListProps {
  tags: readonly string[];
  /** Show at most this many, then "+N". */
  limit?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Read-only row of a recipe's tags. Renders nothing when there are none. */
export function TagList({ tags, limit, style, testID }: TagListProps) {
  const { t } = useTranslation();
  if (!tags.length) return null;
  const ordered = sortTags(tags);
  const shown = limit ? ordered.slice(0, limit) : ordered;
  const hidden = ordered.length - shown.length;
  return (
    <View style={[styles.row, style]} testID={testID} accessibilityLabel={t('tags.listLabel')}>
      {shown.map((tag) => (
        <Chip key={tag} label={tagLabel(t, tag)} variant="tag" />
      ))}
      {hidden > 0 ? <Chip label={`+${hidden}`} variant="tag" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.xs,
  },
});
