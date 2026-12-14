import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Chip } from '@/components/ui/Chip';
import { Colors, Typography, themedStyles } from '@/theme';
import { useInputDirection } from '@/i18n';
import { TAG_GROUPS, TAG_LIMITS, isBuiltInTag, normalizeTags, type TagGroup } from './recipeTags';
import { tagLabel } from './TagList';

export interface TagPickerProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  /** A tag worth offering (e.g. the time tag that matches the prep time). */
  suggestedTag?: string;
  error?: string;
}

const GROUP_ORDER: TagGroup[] = ['diet', 'kosher', 'equipment', 'time', 'occasion'];

/**
 * Tags for a recipe: tap built-in tags (diet, kosher, equipment, time, occasion)
 * and add your own for anything the list or the import missed.
 */
export function TagPicker({ tags, onChange, suggestedTag, error }: TagPickerProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const inputDirection = useInputDirection(draft);
  const [expanded, setExpanded] = useState(tags.some((tag) => isBuiltInTag(tag)) || false);
  const customTags = tags.filter((tag) => !isBuiltInTag(tag));
  const atLimit = tags.length >= TAG_LIMITS.maxTags;

  const toggle = (tag: string) =>
    onChange(tags.includes(tag) ? tags.filter((item) => item !== tag) : normalizeTags([...tags, tag]));

  const addCustom = () => {
    const value = draft.trim();
    if (!value || atLimit) return;
    onChange(normalizeTags([...tags, value]));
    setDraft('');
  };

  const showSuggestion = suggestedTag && !tags.includes(suggestedTag);

  return (
    <View style={styles.block} testID="tag-picker">
      <View style={styles.header}>
        <Text variant="bodySmall" style={styles.label}>
          {t('tags.pickerLabel')}
        </Text>
        <Pressable
          onPress={() => setExpanded((value) => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={styles.toggle}
          testID="tag-picker-toggle"
        >
          <Text variant="bodySmall" style={styles.toggleText}>
            {expanded ? t('tags.hideOptions') : t('tags.showOptions')}
          </Text>
        </Pressable>
      </View>

      {tags.length > 0 ? (
        <View style={styles.row} testID="tag-picker-selected">
          {tags.map((tag) => (
            <Chip
              key={tag}
              label={tagLabel(t, tag)}
              selected
              removable
              onPress={() => toggle(tag)}
              accessibilityLabel={t('tags.remove', { tag: tagLabel(t, tag) })}
            />
          ))}
        </View>
      ) : (
        <Text variant="caption" style={styles.muted}>
          {t('tags.none')}
        </Text>
      )}

      {showSuggestion ? (
        <View style={styles.row}>
          <Chip
            label={t('tags.suggest', { tag: tagLabel(t, suggestedTag) })}
            variant="tag"
            onPress={() => toggle(suggestedTag)}
            testID="tag-suggestion"
          />
        </View>
      ) : null}

      {expanded ? (
        <View style={styles.groups}>
          {GROUP_ORDER.map((group) => (
            <View key={group} style={styles.group}>
              <Text variant="caption" style={styles.groupTitle}>
                {t(`tags.groups.${group}`)}
              </Text>
              <View style={styles.row}>
                {TAG_GROUPS[group].map((tag) => (
                  <Chip
                    key={tag}
                    label={tagLabel(t, tag)}
                    selected={tags.includes(tag)}
                    onPress={() => toggle(tag)}
                    testID={`tag-option-${tag}`}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.customRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={addCustom}
          placeholder={t('tags.customPlaceholder')}
          placeholderTextColor={Colors.muted}
          maxLength={TAG_LIMITS.maxLength}
          returnKeyType="done"
          editable={!atLimit}
          style={[styles.input, inputDirection]}
          accessibilityLabel={t('tags.customLabel')}
          testID="tag-custom-input"
        />
        <Pressable
          onPress={addCustom}
          disabled={!draft.trim() || atLimit}
          style={({ pressed }) => [styles.addButton, (!draft.trim() || atLimit) && styles.addDisabled, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('tags.customAdd')}
          testID="tag-custom-add"
        >
          <Text variant="bodySmall" style={styles.addText}>
            {t('tags.customAdd')}
          </Text>
        </Pressable>
      </View>
      {customTags.length === 0 ? (
        <Text variant="caption" style={styles.muted}>
          {t('tags.customHint')}
        </Text>
      ) : null}
      {atLimit ? (
        <Text variant="caption" style={styles.muted}>
          {t('tags.limit', { count: TAG_LIMITS.maxTags })}
        </Text>
      ) : null}
      {error ? (
        <Text variant="caption" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  block: { marginBottom: Typography.spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { color: Colors.ink, fontWeight: '500' },
  toggle: { minHeight: Typography.minTap, justifyContent: 'center', paddingHorizontal: Typography.spacing.xs },
  toggleText: { color: Colors.accent, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Typography.spacing.xs, marginBottom: Typography.spacing.xs },
  muted: { color: Colors.muted, marginBottom: Typography.spacing.xs },
  groups: { marginTop: Typography.spacing.xs },
  group: { marginBottom: Typography.spacing.sm },
  groupTitle: { color: Colors.muted, fontWeight: '700', marginBottom: 4 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: Typography.spacing.sm, marginTop: Typography.spacing.xs },
  input: {
    flex: 1,
    minWidth: 0, // a text box otherwise keeps a built-in width and pushes the row wider than the form
    width: 0,
    minHeight: Typography.minTap,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: Typography.spacing.md,
    backgroundColor: Colors.fill,
    color: Colors.ink,
    fontFamily: Typography.body,
    fontSize: 15,
    textAlign: 'auto',
  },
  addButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.accent,
  },
  addDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  addText: { color: Colors.onAccent, fontWeight: '600' },
  error: { color: Colors.error },
}));
