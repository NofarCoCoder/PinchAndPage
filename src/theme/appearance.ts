// Light, dark, or follow the phone ("system"), remembered on the device.
import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ColorScheme } from './index';

export type AppearancePreference = 'system' | 'light' | 'dark';
export const APPEARANCE_STORAGE_KEY = 'pinchandpage.appearance';

const isPreference = (value: unknown): value is AppearancePreference =>
  value === 'system' || value === 'light' || value === 'dark';

// On the web the saved choice can be read straight away, so the first frame is right.
function readWebPreference(): AppearancePreference | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    return isPreference(saved) ? saved : null;
  } catch {
    return null;
  }
}

let preference: AppearancePreference = readWebPreference() ?? 'system';
let ready = Platform.OS === 'web';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** Tells iOS/Android which scheme to use for their own parts (alerts, keyboard, pickers). */
function applyToSystem(value: AppearancePreference) {
  try {
    Appearance.setColorScheme(value === 'system' ? 'unspecified' : value);
  } catch {
    // Older platforms: their own parts simply follow the phone.
  }
}

/** Loads the saved choice; the root layout waits for this before the first screen. */
export async function initAppearance(): Promise<void> {
  try {
    const saved = await AsyncStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (isPreference(saved)) preference = saved;
  } catch {
    // Keep "system".
  }
  ready = true;
  if (preference !== 'system') applyToSystem(preference);
  emit();
}

export function getAppearancePreference(): AppearancePreference {
  return preference;
}

export function setAppearancePreference(value: AppearancePreference): void {
  if (value === preference) return;
  preference = value;
  applyToSystem(value);
  AsyncStorage.setItem(APPEARANCE_STORAGE_KEY, value).catch(() => undefined);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppearancePreference(): AppearancePreference {
  return useSyncExternalStore(subscribe, getAppearancePreference, getAppearancePreference);
}

export function isAppearanceReady(): boolean {
  return ready;
}

/** The scheme to draw: the saved choice, or the phone's when it's "system". */
export function resolveScheme(value: AppearancePreference, system: string | null | undefined): ColorScheme {
  if (value === 'light' || value === 'dark') return value;
  return system === 'dark' ? 'dark' : 'light';
}

export function useResolvedScheme(): ColorScheme {
  const value = useAppearancePreference();
  const system = useColorScheme();
  return resolveScheme(value, system);
}
