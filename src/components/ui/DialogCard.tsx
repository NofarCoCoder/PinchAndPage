import React from 'react';
import { ScrollView, View } from 'react-native';
import { styles } from './DialogCard.styles';

export interface DialogCardProps {
  children: React.ReactNode;
  /** "dialog": a card floating over a dimmed screen. "page": the same content as a full page. */
  variant?: 'dialog' | 'page';
  testID?: string;
}

/**
 * The card a form opens in. It never grows wider than a comfortable reading
 * width, never taller than the screen, and scrolls inside when its content is
 * long. The padding sits inside the scrolling area, so button shadows and
 * focused fields at the edges are never cut off.
 */
export function DialogCard({ children, variant = 'dialog', testID }: DialogCardProps) {
  const page = variant === 'page';
  return (
    <View style={page ? styles.page : styles.dialog} testID={testID}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={page ? styles.pageContent : styles.dialogContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}
