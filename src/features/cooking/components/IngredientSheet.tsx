import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import Animated, { ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { Text } from '@/components/ui/Text';
import { Colors, Typography, themedStyles, glass } from '@/theme';
import { conversionsFor, swapsFor } from '../utils/ingredientHelp';

export interface IngredientSheetProps {
  /** The ingredient line, e.g. "1 cup milk"; null hides the sheet. */
  ingredient: string | null;
  onClose: () => void;
}

/**
 * Tapping ⓘ next to an ingredient: the same amount in other units, and common
 * swaps (vegan, dairy-free, egg-free, gluten-free, or what's in the pantry).
 */
export function IngredientSheet({ ingredient, onClose }: IngredientSheetProps) {
  const { t, i18n } = useTranslation();
  const hebrew = i18n.language.startsWith('he');
  const conversions = useMemo(() => (ingredient ? conversionsFor(ingredient) : []), [ingredient]);
  const swaps = useMemo(() => (ingredient ? swapsFor(ingredient) : []), [ingredient]);

  return (
    <Modal visible={ingredient !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('ingredient.close')} />
      <Animated.View
        entering={SlideInDown.springify().duration(300).dampingRatio(0.8).reduceMotion(ReduceMotion.System)}
        style={styles.sheet}
        testID="ingredient-sheet"
      >
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Text variant="h3" style={styles.title} numberOfLines={2}>
            {ingredient}
          </Text>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('ingredient.close')} style={styles.close} testID="ingredient-sheet-close">
            <Ionicons name="close" size={22} color={Colors.ink} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {conversions.length ? (
            <>
              <View style={styles.sectionHead}>
                <Ionicons name="swap-horizontal" size={18} color={Colors.accent} />
                <Text variant="bodyMedium" style={styles.sectionTitle}>
                  {t('ingredient.convert')}
                </Text>
              </View>
              <View style={styles.conversions} testID="ingredient-conversions">
                {conversions.map((item) => (
                  <View key={item.unit} style={styles.conversion}>
                    <Text style={styles.conversionAmount}>{item.amount}</Text>
                    <Text variant="caption" style={styles.conversionUnit}>
                      {t(`ingredient.units.${item.unit}`)}
                    </Text>
                  </View>
                ))}
              </View>
              <Text variant="caption" style={styles.note}>
                {t('ingredient.convertNote')}
              </Text>
            </>
          ) : swaps.length ? null : (
            <Text variant="bodySmall" style={styles.empty}>
              {t('ingredient.convertNone')}
            </Text>
          )}

          {swaps.length ? (
            <View style={[styles.sectionHead, conversions.length ? styles.sectionGap : null]}>
              <Ionicons name="leaf-outline" size={18} color={Colors.accent} />
              <Text variant="bodyMedium" style={styles.sectionTitle}>
                {t('ingredient.swap')}
              </Text>
            </View>
          ) : null}
          {swaps.length ? (
            swaps.map((swap) => (
              <View key={swap.en} style={styles.swap} testID="ingredient-swap">
                <Text variant="bodyLarge" style={styles.swapText}>
                  {hebrew ? swap.he : swap.en}
                </Text>
                {swap.noteEn ? (
                  <Text variant="bodySmall" style={styles.swapNote}>
                    {hebrew ? swap.noteHe : swap.noteEn}
                  </Text>
                ) : null}
                <View style={styles.tags}>
                  {swap.tags.map((tag) => (
                    <View key={tag} style={[styles.tag, tag === 'vegan' && styles.tagVegan]}>
                      <Text variant="caption" style={[styles.tagText, tag === 'vegan' && styles.tagVeganText]}>
                        {t(`ingredient.tags.${tag}`)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ))
          ) : (
            <Text variant="bodySmall" style={[styles.empty, styles.sectionGap]}>
              {t('ingredient.swapNone')}
            </Text>
          )}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = themedStyles((Colors, Shadows) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.4)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: '80%',
    backgroundColor: Colors.paper,
    borderTopLeftRadius: Typography.radius.lg,
    borderTopRightRadius: Typography.radius.lg,
    paddingBottom: Typography.spacing.xl,
    boxShadow: Shadows.book,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    marginTop: Typography.spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.lg,
    paddingTop: Typography.spacing.md,
    paddingBottom: Typography.spacing.sm,
  },
  title: {
    flex: 1,
    color: Colors.ink,
  },
  close: {
    width: Typography.minTap,
    height: Typography.minTap,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Typography.minTap / 2,
    backgroundColor: Colors.surface,
  },
  body: {
    paddingHorizontal: Typography.spacing.lg,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.xs,
    marginBottom: Typography.spacing.sm,
  },
  sectionGap: {
    marginTop: Typography.spacing.lg,
  },
  sectionTitle: {
    color: Colors.accent,
    fontWeight: '700',
  },
  conversions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
  },
  conversion: {
    minWidth: 84,
    paddingVertical: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  conversionAmount: {
    fontFamily: Typography.heading,
    fontWeight: '500',
    fontSize: 26,
    lineHeight: 32,
    color: Colors.ink,
  },
  conversionUnit: {
    color: Colors.muted,
  },
  note: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
  },
  empty: {
    color: Colors.muted,
  },
  swap: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Typography.radius.md,
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.sm,
  },
  swapText: {
    color: Colors.ink,
  },
  swapNote: {
    color: Colors.muted,
    marginTop: 2,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: Typography.spacing.sm,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Typography.radius.pill,
    backgroundColor: Colors.accentSoft,
  },
  tagText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  tagVegan: {
    backgroundColor: Colors.successSoft,
  },
  tagVeganText: {
    color: Colors.success,
  },
}));
