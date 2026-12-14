// The color theme and font picked in Settings, remembered on the device.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_CUSTOM_COLOR, DEFAULT_PALETTE, PALETTE_IDS, type PaletteId } from './index';
import { DEFAULT_FONT, FONT_IDS, type FontId } from './fonts';

/** How big text is, on top of the phone's own setting (and the iPad's larger text). */
export const TEXT_SIZES = { small: 0.9, normal: 1, large: 1.12, larger: 1.25 } as const;
export type TextSize = keyof typeof TEXT_SIZES;

export type Look = { palette: PaletteId; custom: string; font: FontId; textSize: TextSize };
export const LOOK_STORAGE_KEY = 'pinchandpage.look';
const LOOK_VERSION = 2;

const DEFAULT_LOOK: Look = { palette: DEFAULT_PALETTE, custom: DEFAULT_CUSTOM_COLOR, font: DEFAULT_FONT, textSize: 'normal' };
const HEX = /^#[0-9A-F]{6}$/i;

/** A saved value, with anything unknown (an older or damaged save) replaced by the default. */
export function parseLook(raw: string | null | undefined): Look {
  if (!raw) return DEFAULT_LOOK;
  try {
    const value = JSON.parse(raw) as Partial<Look> & { v?: number };
    // Saves from before the default became sapphire (no version) start on the new default colour once.
    const paletteKnown = value.palette === 'custom' || (PALETTE_IDS as readonly string[]).includes(value.palette as string);
    return {
      palette: value.v === LOOK_VERSION && paletteKnown ? (value.palette as PaletteId) : DEFAULT_PALETTE,
      custom: typeof value.custom === 'string' && HEX.test(value.custom) ? value.custom.toUpperCase() : DEFAULT_CUSTOM_COLOR,
      font: (FONT_IDS as readonly string[]).includes(value.font as string) ? (value.font as FontId) : DEFAULT_FONT,
      textSize: value.textSize && value.textSize in TEXT_SIZES ? value.textSize : 'normal',
    };
  } catch {
    return DEFAULT_LOOK;
  }
}

// On the web the saved choice can be read straight away, so the first frame is right.
function readWeb(): Look | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return parseLook(window.localStorage.getItem(LOOK_STORAGE_KEY));
  } catch {
    return null;
  }
}

let look: Look = readWeb() ?? DEFAULT_LOOK;
let ready = Platform.OS === 'web';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** Loads the saved choice; the root layout waits for this before the first screen. */
export async function initLook(): Promise<void> {
  try {
    look = parseLook(await AsyncStorage.getItem(LOOK_STORAGE_KEY));
  } catch {
    // Keep the defaults.
  }
  ready = true;
  emit();
}

export function isLookReady(): boolean {
  return ready;
}

export function getLook(): Look {
  return look;
}

export function setLook(change: Partial<Look>): void {
  const next = { ...look, ...change };
  if (next.palette === look.palette && next.font === look.font && next.custom === look.custom && next.textSize === look.textSize) return;
  look = next;
  AsyncStorage.setItem(LOOK_STORAGE_KEY, JSON.stringify({ ...next, v: LOOK_VERSION })).catch(() => undefined);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLook(): Look {
  return useSyncExternalStore(subscribe, getLook, getLook);
}
