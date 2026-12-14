import { Platform } from 'react-native';

// Where to go after signing in, when a signed-out visitor opened a link that
// needs an account (a shared cookbook or recipe). On the website it survives
// the page reload that signing in with Google causes.
const KEY = 'pinchandpage.afterSignIn';
let pending: string | null = null;

function storage(): Storage | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Only addresses inside the app are kept, so a crafted link can't send anyone elsewhere. */
function isInAppPath(path: string): boolean {
  return /^\/share\/[0-9a-f]{32,64}$/i.test(path);
}

export function rememberAfterSignIn(path: string): void {
  if (!isInAppPath(path)) return;
  pending = path;
  storage()?.setItem(KEY, path);
}

/** The remembered address, once; null when there is none. */
export function takeAfterSignIn(): string | null {
  const path = pending ?? storage()?.getItem(KEY) ?? null;
  pending = null;
  storage()?.removeItem(KEY);
  return path && isInAppPath(path) ? path : null;
}
