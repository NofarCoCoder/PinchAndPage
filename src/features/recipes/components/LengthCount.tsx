import { Text } from '@/components/ui/Text';
import { styles } from './LengthCount.styles';
/** "64/80" under a box once the text gets near its limit; red when over. */
export function LengthCount({ text, max, testID }: { text: string; max: number; testID?: string }) {
  const length = text.trim().length;
  if (length < max * 0.75) return null;
  const over = length > max;
  return (
    <Text variant="caption" style={[styles.count, over && styles.over]} testID={testID} accessibilityLiveRegion="polite">
      {length}/{max}
    </Text>
  );
}
