import { Platform } from 'react-native';

/** The public website. Links people open from email or messages land here. */
export const WEBSITE_ORIGIN = 'https://pinch-and-page.netlify.app';

/**
 * The website address to send people back to: the one in use on the web
 * (so a test copy links to itself), the public site from the phone app.
 */
export function siteOrigin(): string {
  return Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : WEBSITE_ORIGIN;
}
