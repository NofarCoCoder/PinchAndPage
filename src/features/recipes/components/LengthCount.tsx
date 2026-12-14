import React from 'react';
import { Text } from '@/components/ui/Text';
import { themedStyles } from '@/theme';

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

const styles = themedStyles((Colors) => ({
  count: {
    color: Colors.muted,
    alignSelf: 'flex-end', // the end of the line: right in English, left in Hebrew
    marginTop: 2,
  },
  over: {
    color: Colors.error,
    fontWeight: '700',
  },
}));
