// Reading text aloud. expo-speech is a native module: an older development
// build without it falls back to the browser voice on web, or does nothing.
import { Platform } from 'react-native';
import { hasNativeModule } from '@/lib/nativeModules';
import type * as SpeechModule from 'expo-speech';

let speech: typeof SpeechModule | null | undefined;

function load(): typeof SpeechModule | null {
  if (speech !== undefined) return speech;
  if (!hasNativeModule('ExpoSpeech')) return (speech = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module
    speech = require('expo-speech') as typeof SpeechModule;
  } catch {
    speech = null;
  }
  return speech;
}

/** Hebrew text gets a Hebrew voice, whatever language the app is in. */
export function voiceLanguageFor(text: string): string {
  return /[֐-׿]/.test(text) ? 'he-IL' : 'en-US';
}

export function speak(text: string, onDone?: () => void): void {
  stopSpeaking();
  const language = voiceLanguageFor(text);
  const module = load();
  if (module) {
    module.speak(text, { language, rate: 0.95, onDone, onStopped: onDone, onError: onDone });
    return;
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.onend = () => onDone?.();
    utterance.onerror = () => onDone?.();
    window.speechSynthesis.speak(utterance);
    return;
  }
  onDone?.();
}

export function stopSpeaking(): void {
  const module = load();
  if (module) {
    module.stop().catch(() => undefined);
    return;
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
