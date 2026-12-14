import React from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import {
  Colors,
  FONT_IDS,
  FontChoices,
  PALETTE_IDS,
  ThemePalettes,
  Typography,
  getActiveScheme,
  themedStyles,
  type FontId,
  type PaletteId,
} from '@/theme';
import { TEXT_SIZES, setLook, useLook, type TextSize } from '@/theme/look';
import { hslToHex } from '@/theme/colorMath';
import { tapFeedback } from '@/lib/haptics';
import { reopenMenuAfterRedraw } from './menuReopen';

/**
 * Color themes as small previews: a page in the theme's background with a
 * card, two lines of text and a button in its accent, drawn in the current
 * light or dark scheme. The app redraws in the new theme straight away.
 */
export function ThemePicker() {
  const { t } = useTranslation();
  const { palette: current } = useLook();
  const scheme = getActiveScheme();
  const choose = (id: PaletteId) => {
    tapFeedback();
    if (id === current) return;
    reopenMenuAfterRedraw('settings');
    setLook({ palette: id });
  };
  return (
    <View style={styles.themeGrid} accessibilityRole="radiogroup" accessibilityLabel={t('settings.theme')}>
      {PALETTE_IDS.map((id) => {
        const c = ThemePalettes[id][scheme];
        const selected = id === current;
        return (
          <Pressable
            key={id}
            onPress={() => choose(id)}
            style={({ pressed }) => [styles.themeTile, pressed && styles.pressed]}
            accessibilityRole="radio"
            accessibilityState={{ selected }} aria-checked={selected}
            accessibilityLabel={t(`settings.themes.${id}`)}
            testID={`theme-${id}`}
          >
            <View style={[styles.preview, { backgroundColor: c.paper }, selected && { borderColor: c.accent, borderWidth: 2 }]}>
              <View style={[styles.previewCard, { backgroundColor: c.raised, borderColor: c.border }]}>
                <View style={[styles.previewLine, { backgroundColor: c.ink, width: '70%' }]} />
                <View style={[styles.previewLine, { backgroundColor: c.muted, width: '45%', opacity: 0.6 }]} />
              </View>
              <View style={[styles.previewButton, { backgroundColor: c.accent }]} />
              {selected ? (
                <View style={[styles.check, { backgroundColor: c.accent }]}>
                  <Ionicons name="checkmark" size={12} color={c.onAccent} />
                </View>
              ) : null}
            </View>
            <Text variant="caption" style={[styles.themeName, selected && styles.themeNameSelected]} numberOfLines={1}>
              {t(`settings.themes.${id}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Three rings of colors: bright on the outside, softer inside, dusty nearest the middle.
const WHEEL = 280;
const RINGS = [
  { count: 24, radius: 122, size: 26, s: 78, l: 50 },
  { count: 18, radius: 88, size: 24, s: 48, l: 52 },
  { count: 12, radius: 56, size: 22, s: 24, l: 46 },
] as const;
const WHEEL_COLORS = RINGS.flatMap((ring) =>
  Array.from({ length: ring.count }, (_, i) => {
    const angle = (i / ring.count) * 2 * Math.PI - Math.PI / 2;
    return {
      hex: hslToHex({ h: (i / ring.count) * 360, s: ring.s, l: ring.l }),
      left: WHEEL / 2 + ring.radius * Math.cos(angle) - ring.size / 2,
      top: WHEEL / 2 + ring.radius * Math.sin(angle) - ring.size / 2,
      size: ring.size,
    };
  })
);

/**
 * A circle of colors: tap any one and the whole app is themed from it (the
 * page, buttons, links and highlights, made readable in light and dark).
 * The middle shows the color in use.
 */
export function ColorWheel() {
  const { t } = useTranslation();
  const { palette, custom } = useLook();
  const chosen = palette === 'custom' ? custom : null;
  const choose = (hex: string) => {
    tapFeedback();
    if (hex === chosen) return;
    reopenMenuAfterRedraw('settings');
    setLook({ palette: 'custom', custom: hex });
  };
  return (
    <View style={styles.wheelWrap}>
      <View style={styles.wheel} accessibilityRole="radiogroup" accessibilityLabel={t('settings.colorWheel')} testID="color-wheel">
        {WHEEL_COLORS.map((dot) => {
          const selected = dot.hex === chosen;
          return (
            <Pressable
              key={dot.hex + dot.left}
              onPress={() => choose(dot.hex)}
              hitSlop={2}
              accessibilityRole="radio"
              accessibilityState={{ selected }} aria-checked={selected}
              accessibilityLabel={dot.hex}
              testID={`wheel-${dot.hex}`}
              style={({ pressed }) => [
                styles.dot,
                { left: dot.left, top: dot.top, width: dot.size, height: dot.size, borderRadius: dot.size / 2, backgroundColor: dot.hex },
                selected && styles.dotSelected,
                pressed && styles.dotPressed,
              ]}
            />
          );
        })}
        <View style={[styles.wheelCenter, { backgroundColor: chosen ?? Colors.accent }]}>
          <Ionicons name={chosen ? 'color-palette' : 'color-palette-outline'} size={20} color="#FFFFFF" />
        </View>
      </View>
      <Text variant="caption" style={styles.wheelHint}>
        {chosen ? t('settings.colorWheelChosen') : t('settings.colorWheelHint')}
      </Text>
    </View>
  );
}

/** Text size on top of the phone's own setting. */
export function TextSizePicker() {
  const { t } = useTranslation();
  const { textSize } = useLook();
  const sizes = Object.keys(TEXT_SIZES) as TextSize[];
  return (
    <View style={styles.sizeRow} accessibilityRole="radiogroup" accessibilityLabel={t('settings.textSize')}>
      {sizes.map((size) => {
        const selected = size === textSize;
        return (
          <Pressable
            key={size}
            onPress={() => {
              tapFeedback();
              setLook({ textSize: size });
            }}
            style={[styles.sizeOption, selected && styles.sizeSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected }} aria-checked={selected}
            accessibilityLabel={t(`settings.textSizes.${size}`)}
            testID={`text-size-${size}`}
          >
            <Text style={[styles.sizeGlyph, { fontSize: Math.round(17 * TEXT_SIZES[size]) }]} allowFontScaling={false}>
              {t('settings.textSizeGlyph')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fonts as a list, each name drawn in its own font with a short sample. */
export function FontPicker() {
  const { t } = useTranslation();
  const { font: current } = useLook();
  const choose = (id: FontId) => {
    tapFeedback();
    if (id === current) return;
    reopenMenuAfterRedraw('settings');
    setLook({ font: id });
  };
  return (
    <View style={styles.fontList} accessibilityRole="radiogroup" accessibilityLabel={t('settings.font')}>
      {FONT_IDS.map((id, index) => {
        const font = FontChoices[id];
        const selected = id === current;
        return (
          <Pressable
            key={id}
            onPress={() => choose(id)}
            style={({ pressed }) => [styles.fontRow, index > 0 && styles.fontDivider, pressed && styles.rowPressed]}
            accessibilityRole="radio"
            accessibilityState={{ selected }} aria-checked={selected}
            accessibilityLabel={t(`settings.fonts.${id}`)}
            testID={`font-${id}`}
          >
            <View style={styles.fontText}>
              <Text style={[styles.fontName, { fontFamily: font.heading, fontWeight: font.headingWeight }]}>
                {t(`settings.fonts.${id}`)}
              </Text>
              <Text style={[styles.fontSample, { fontFamily: font.body }]} numberOfLines={1}>
                {t('settings.fontSample')}
              </Text>
            </View>
            {selected ? <Ionicons name="checkmark" size={22} color={Colors.accent} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  wheelWrap: {
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  wheel: {
    width: WHEEL,
    height: WHEEL,
    direction: 'ltr',
  },
  dot: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.18)',
  },
  dotSelected: {
    borderWidth: 3,
    borderColor: Colors.ink,
    transform: [{ scale: 1.25 }],
    zIndex: 1,
  },
  dotPressed: {
    transform: [{ scale: 0.9 }],
  },
  wheelCenter: {
    position: 'absolute',
    left: WHEEL / 2 - 26,
    top: WHEEL / 2 - 26,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    boxShadow: '0px 4px 14px rgba(0, 0, 0, 0.2)',
  },
  wheelHint: {
    color: Colors.muted,
    textAlign: 'center',
  },
  sizeRow: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  sizeOption: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  sizeSelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  sizeGlyph: {
    color: Colors.ink,
    fontWeight: '600',
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
  },
  themeTile: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
  },
  preview: {
    width: '100%',
    aspectRatio: 0.9,
    borderRadius: 14,
    borderCurve: 'continuous',
    padding: 8,
    gap: 6,
    justifyContent: 'flex-end',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  previewCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 6,
    padding: 6,
    gap: 4,
  },
  previewLine: {
    height: 4,
    borderRadius: 2,
  },
  previewButton: {
    height: 12,
    borderRadius: 4,
  },
  check: {
    position: 'absolute',
    top: 6,
    end: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeName: {
    color: Colors.muted,
  },
  themeNameSelected: {
    color: Colors.ink,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
  fontList: {
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: Colors.raised,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  fontRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 60,
    paddingHorizontal: Typography.spacing.md,
    paddingVertical: Typography.spacing.sm,
  },
  fontDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  rowPressed: {
    backgroundColor: Colors.fill,
  },
  fontText: {
    flex: 1,
    gap: 2,
  },
  fontName: {
    color: Colors.ink,
    fontSize: 18,
    lineHeight: 24,
  },
  fontSample: {
    color: Colors.muted,
    fontSize: 14,
    lineHeight: 19,
  },
}));
