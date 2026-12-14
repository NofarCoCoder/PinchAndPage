/* eslint-disable import/no-named-as-default-member -- i18next's documented API is the default instance */
// App languages: English and Hebrew (right-to-left).
//  * First launch is in English; the choice in the language picker is
//    saved and wins from then on.
//  * Hebrew switches the whole layout to right-to-left at once, without restarting
//    the app: the root view's `direction` style follows the language.
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { I18nManager, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './locales/en';
import he from './locales/he';

export const LANGUAGES = [
  { code: 'en', nativeName: 'English', rtl: false },
  { code: 'he', nativeName: 'עברית', rtl: true },
] as const;
export type AppLanguage = (typeof LANGUAGES)[number]['code'];

const STORAGE_KEY = 'pinchandpage.language';

export function isRtlLanguage(language: string): boolean {
  return LANGUAGES.some((entry) => entry.code === language && entry.rtl);
}

function supported(code: string | null | undefined): AppLanguage | undefined {
  return LANGUAGES.find((entry) => entry.code === code)?.code;
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, he: { translation: he } },
  // English until someone picks another language (the choice is remembered).
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

/**
 * Lines the layout direction up with the language — immediately, with no restart.
 * The screens get their direction from the `direction` style that
 * `useLayoutDirection()` feeds into the root view (and the side menu's modal),
 * so React Native's start-up-only I18nManager flag is only kept in step for
 * native pieces (navigation gestures) and takes effect on the next launch.
 */
function applyDirection(language: AppLanguage): void {
  const rtl = isRtlLanguage(language);
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = language;
    }
    return;
  }
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
}

/** 'rtl' for Hebrew, 'ltr' otherwise; re-renders when the language changes. */
export function useLayoutDirection(): 'rtl' | 'ltr' {
  const { i18n: instance } = useTranslation();
  return isRtlLanguage(instance.language) ? 'rtl' : 'ltr';
}

/**
 * Direction and alignment for a text box: the app's direction while it is
 * empty (so a Hebrew placeholder sits on the right), then the direction of what
 * was typed (an English ingredient in the Hebrew app reads left-to-right).
 */
export function inputDirectionStyle(appDirection: 'rtl' | 'ltr', value?: string) {
  const first = value ? /[A-Za-z\u00C0-\u024F\u0590-\u05FF\u0600-\u06FF]/.exec(value) : null;
  const direction = first ? (/[\u0590-\u05FF\u0600-\u06FF]/.test(first[0]) ? 'rtl' : 'ltr') : appDirection;
  return {
    writingDirection: direction,
    textAlign: direction === 'rtl' ? ('right' as const) : ('left' as const),
  };
}

/** Text-box direction for the current language; see inputDirectionStyle. */
export function useInputDirection(value?: string) {
  return inputDirectionStyle(useLayoutDirection(), value);
}

/** Loads the saved language (if any) before the first screen is shown. */
export async function initLanguage(): Promise<void> {
  let language = i18n.language as AppLanguage;
  try {
    const saved = supported(await AsyncStorage.getItem(STORAGE_KEY));
    if (saved) language = saved;
  } catch {
    // Keep the device language.
  }
  if (language !== i18n.language) await i18n.changeLanguage(language);
  applyDirection(language);
}

/** Switches language, remembers it, and flips the layout direction straight away. */
export async function setAppLanguage(language: AppLanguage): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Still switch for this session.
  }
  await i18n.changeLanguage(language);
  applyDirection(language);
}

// English text → translation key, so messages that arrive as English sentences
// (form validation, server errors) can still be shown in the current language.
const englishToKey = new Map<string, string>();
(function index(node: Record<string, unknown>, prefix: string) {
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      if (!englishToKey.has(value) && !/_(one|two|many|other)$/.test(key)) englishToKey.set(value, path);
    } else if (value && typeof value === 'object') {
      index(value as Record<string, unknown>, path);
    }
  }
})(en as unknown as Record<string, unknown>, '');

/** Translates a known English message; anything else is returned unchanged. */
export function translateMessage(message: string | null | undefined): string {
  if (!message) return '';
  const key = englishToKey.get(message);
  return key ? i18n.t(key) : message;
}

export function currentLanguage(): AppLanguage {
  return supported(i18n.language) ?? 'en';
}

export default i18n;
