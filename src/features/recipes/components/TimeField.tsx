import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Colors, Typography, themedStyles, glass } from '@/theme';
import { useTextScale } from '@/theme/scale';
import { cleanAmount, joinTime, splitTime, type TimeUnit } from '../utils/timeInput';

const UNITS: TimeUnit[] = ['minutes', 'hours'];

/**
 * The recipe's total time: a box that takes numbers only, beside a drop-down
 * of minutes or hours. Reports the time as text the rest of the app reads
 * ("45 min", "1.5 hr"), or undefined when empty.
 */
export function TimeField({
  value,
  onChange,
  testID = 'recipe-time',
}: {
  value: string | undefined;
  onChange: (prepTime: string | undefined) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const textScale = useTextScale();
  const [input, setInput] = useState(() => splitTime(value));
  const [open, setOpen] = useState(false);

  const update = (next: typeof input) => {
    setInput(next);
    onChange(joinTime(next));
  };
  const unitName = (unit: TimeUnit) => t(unit === 'hours' ? 'editor.timeHours' : 'editor.timeMinutes');

  return (
    <View>
      <Text variant="bodySmall" style={styles.label}>
        {t('editor.timeLabel')}
      </Text>
      <View style={styles.row}>
        <TextInput
          value={input.amount}
          onChangeText={(text) => update({ ...input, amount: cleanAmount(text, input.unit) })}
          keyboardType={input.unit === 'hours' ? 'decimal-pad' : 'number-pad'}
          inputMode={input.unit === 'hours' ? 'decimal' : 'numeric'}
          placeholder={input.unit === 'hours' ? '1.5' : '45'}
          placeholderTextColor={Colors.muted}
          maxLength={6}
          accessibilityLabel={`${t('editor.timeLabel')} (${unitName(input.unit)})`}
          style={[styles.box, styles.number, { fontSize: 17 * textScale }]}
          testID={`${testID}-amount`}
        />
        <View style={styles.unitColumn}>
          <Pressable
            onPress={() => setOpen((shown) => !shown)}
            accessibilityRole="button"
            accessibilityLabel={`${t('editor.timeUnit')}: ${unitName(input.unit)}`}
            accessibilityState={{ expanded: open }}
            style={({ pressed }) => [styles.box, styles.unit, open && styles.boxOpen, pressed && styles.pressed]}
            testID={`${testID}-unit`}
          >
            <Text variant="bodyMedium" style={styles.unitText}>
              {unitName(input.unit)}
            </Text>
            <View style={[styles.chevron, open && styles.chevronOpen]} />
          </Pressable>
          {open ? (
            <View style={styles.list} accessibilityRole="menu">
              {UNITS.map((unit, index) => {
                const selected = unit === input.unit;
                return (
                  <Pressable
                    key={unit}
                    onPress={() => {
                      setOpen(false);
                      if (!selected) update({ unit, amount: cleanAmount(input.amount, unit) });
                    }}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected }} aria-checked={selected}
                    style={({ pressed }) => [styles.option, index > 0 && styles.optionDivider, pressed && styles.pressed]}
                    testID={`${testID}-unit-${unit}`}
                  >
                    <Text variant="bodyMedium" style={[styles.optionText, selected && styles.optionSelected]}>
                      {unitName(unit)}
                    </Text>
                    {selected ? <Text style={styles.check}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = themedStyles((Colors) => ({
  label: {
    color: Colors.muted,
    marginBottom: Typography.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.sm,
  },
  box: {
    minHeight: 48,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: Colors.fill,
  },
  boxOpen: {
    borderColor: Colors.accent,
  },
  number: {
    flex: 1,
    minWidth: 0, // a text box otherwise keeps a built-in width and pushes the row wider than the form
    width: 0,
    paddingHorizontal: Typography.spacing.md,
    color: Colors.ink,
    fontFamily: Typography.body,
    textAlign: 'center',
  },
  unitColumn: {
    width: 140,
  },
  unit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Typography.spacing.md,
  },
  unitText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
  // A drawn chevron, like the language drop-down.
  chevron: {
    width: 9,
    height: 9,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: Colors.ink,
    transform: [{ rotate: '45deg' }],
    marginTop: -4,
    marginHorizontal: 4,
  },
  chevronOpen: {
    transform: [{ rotate: '-135deg' }],
    marginTop: 4,
  },
  list: {
    marginTop: Typography.spacing.xs,
    borderRadius: 12,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingHorizontal: Typography.spacing.md,
  },
  optionDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  optionText: {
    color: Colors.ink,
  },
  optionSelected: {
    fontWeight: '700',
  },
  check: {
    color: Colors.accent,
    fontWeight: '700',
  },
}));
