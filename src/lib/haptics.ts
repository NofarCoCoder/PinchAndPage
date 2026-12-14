// Light haptic feedback on iOS. expo-haptics is a native module, so an older
// development build without it simply skips the buzz instead of crashing.
import { Platform } from 'react-native';
import { hasNativeModule } from '@/lib/nativeModules';
import type * as HapticsModule from 'expo-haptics';

let haptics: typeof HapticsModule | null | undefined;

function load(): typeof HapticsModule | null {
  if (haptics !== undefined) return haptics;
  if (Platform.OS !== 'ios' || !hasNativeModule('ExpoHaptics')) return (haptics = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module
    haptics = require('expo-haptics') as typeof HapticsModule;
  } catch {
    haptics = null;
  }
  return haptics;
}

/** A light tap: buttons, toggles, picking a chip. */
export function tapFeedback(): void {
  const module = load();
  module?.impactAsync(module.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** A success buzz: saving, finishing a recipe, a timer ending. */
export function successFeedback(): void {
  const module = load();
  module?.notificationAsync(module.NotificationFeedbackType.Success).catch(() => undefined);
}
