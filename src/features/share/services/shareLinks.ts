import { Platform } from 'react-native';

/** Where shared links point when they are made in the phone app. */
export const WEBSITE_ORIGIN = 'https://pinch-and-page.netlify.app';

const TOKEN = /^[0-9a-f]{32,64}$/;

/** The address someone opens to see a shared cookbook or recipe. */
export function shareUrl(token: string): string {
  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : WEBSITE_ORIGIN;
  return `${origin}/share/${token}`;
}

/**
 * The token in a pasted Pinch & Page link ("…/share/<token>", on the website or
 * as pinchandpage://share/<token>), or null when the text isn't one.
 */
export function shareTokenFrom(text: string): string | null {
  const match = text.trim().match(/(?:^|\/)share\/([0-9a-f]{32,64})(?:[/?#]|$)/i);
  const token = match?.[1]?.toLowerCase() ?? null;
  return token && TOKEN.test(token) ? token : null;
}
