import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { tapFeedback } from '@/lib/haptics';

import { styles } from './Chip.styles';
export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 'toggle' (default) is a selectable option; 'tag' is a read-only label. */
  variant?: 'toggle' | 'tag';
  /** Shows a trailing × and announces the chip as removable. */
  removable?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** Rounded pill used for tags, filters, cookbook choice and language choice. */
export function Chip({
  label,
  selected = false,
  onPress,
  variant = 'toggle',
  removable = false,
  accessibilityLabel,
  testID,
  style,
}: ChipProps) {
  const isTag = variant === 'tag';
  const content = (
    <Text
      variant="bodySmall"
      style={[styles.text, isTag && styles.tagText, selected && styles.textSelected]}
      numberOfLines={1}
    >
      {removable ? `${label}  ×` : label}
    </Text>
  );

  if (!onPress) {
    return (
      <Pressable disabled style={[styles.chip, isTag && styles.tag, style]} testID={testID} accessibilityRole="text">
        {content}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        isTag && styles.tag,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
      accessibilityRole={removable ? 'button' : 'checkbox'}
      accessibilityState={removable ? undefined : { checked: selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}
