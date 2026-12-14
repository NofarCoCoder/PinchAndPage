import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { tapFeedback } from '@/lib/haptics';

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  /** How far it sinks while pressed. 0.97 for buttons and rows, 0.95 for covers. */
  scale?: number;
  /** A light tap on iOS when pressed (off for things that already give feedback). */
  haptic?: boolean;
}

/**
 * Anything you can press sinks a little under your finger and springs back:
 * a 120 ms ease-out, the same frame as the haptic tap. With Reduce Motion on it
 * stays still and only the haptic remains.
 */
export function PressableScale({ style, children, scale = 0.97, haptic = true, onPressIn, ...rest }: PressableScaleProps) {
  const [pressed, setPressed] = React.useState(false);
  const reduceMotion = useReducedMotion();
  return (
    <Pressable
      {...rest}
      onPressIn={(event) => {
        setPressed(true);
        if (haptic) tapFeedback();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        rest.onPressOut?.(event);
      }}
    >
      <Animated.View
        style={[
          style,
          {
            transform: [{ scale: pressed && !reduceMotion ? scale : 1 }],
            transitionProperty: 'transform',
            transitionDuration: 120,
            transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
