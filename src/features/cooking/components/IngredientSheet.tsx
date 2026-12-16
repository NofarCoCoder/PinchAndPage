import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import Animated, { ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { Text } from '@/components/ui/Text';
import { Colors } from '@/theme';
import { conversionsFor, swapsFor } from '../utils/ingredientHelp';

import { styles } from './IngredientSheet.styles';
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
