// The iOS share extension opens the app with "pinchandpage://dataUrl=<key>".
// That is not a screen: send it to the library, where ShareIntentHandler picks
// up the shared link or photos and opens the import flow.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes('dataUrl=')) return '/';
    return path;
  } catch {
    return '/';
  }
}
