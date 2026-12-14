// Two kinds of links open the app without naming a screen:
//  - the iOS share extension: "pinchandpage://dataUrl=<key>" (ShareIntentHandler then opens the import flow)
//  - the end of Google sign-in: "pinchandpage://auth-callback" (the sign-in screen reads the tokens itself)
// Both are sent to the library instead of an unknown route.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes('dataUrl=')) return '/';
    if (path.includes('auth-callback')) return '/';
    return path;
  } catch {
    return '/';
  }
}
