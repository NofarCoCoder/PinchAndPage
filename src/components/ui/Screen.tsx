import React from 'react';
import { View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { themedStyles, wash } from '@/theme';

/**
 * A Screen wrapper that provides a consistent layout and ensures safe area padding.
 */
export const Screen: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
}> = ({ children, style }) => {
  return (
    <SafeAreaView style={[styles.container, style]}>
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
};

const styles = themedStyles((Colors) => ({
  container: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  content: {
    flex: 1,
    padding: 16,
  },
}));
