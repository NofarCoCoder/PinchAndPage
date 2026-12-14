// Is a native module part of this app build?
//
// Some features use native modules that an older development build may not
// include yet (until the next `npx expo run:ios`). Loading such a package
// throws, and in development React Native reports that as an error even when
// the code catches it. So features check here first, and only then load the
// package; when the module is missing they simply skip.
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

/** True when the native module `name` (e.g. "ExpoWidgets") is in this build. Always true on web. */
export function hasNativeModule(name: string): boolean {
  if (Platform.OS === 'web') return true;
  try {
    return requireOptionalNativeModule(name) != null;
  } catch {
    return false;
  }
}
