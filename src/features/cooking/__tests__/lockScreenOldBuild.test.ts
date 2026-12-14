/* eslint-disable @typescript-eslint/no-require-imports -- modules are loaded after Platform is switched */
// An app build made before the lock-screen window was added has no ExpoWidgets
// native module. Starting the app must not even try to load expo-widgets then:
// in development React Native reports a failed load as an error even when caught.
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../timers/alerts', () => ({
  scheduleTimerAlert: jest.fn(async () => undefined),
  cancelTimerAlert: jest.fn(async () => undefined),
  ringInApp: jest.fn(),
}));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn(() => null) }));
const mockWidgetsLoaded = jest.fn();
jest.mock('expo-widgets', () => {
  mockWidgetsLoaded();
  throw new Error("Cannot find native module 'ExpoWidgets'");
});

it('skips the lock-screen window without loading expo-widgets when the build lacks it', async () => {
  const { Platform } = require('react-native');
  Platform.OS = 'ios';
  const { hasNativeModule } = require('@/lib/nativeModules') as typeof import('@/lib/nativeModules');
  expect(hasNativeModule('ExpoWidgets')).toBe(false);

  const { startLockScreenTimers } = require('../timers/lockScreen') as typeof import('../timers/lockScreen');
  const { timerStore } = require('../timers/timerStore') as typeof import('../timers/timerStore');
  startLockScreenTimers();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await timerStore.start({ recipeId: 'r', recipeTitle: 'Cake', label: 'Step 1', seconds: 60, alert: { title: 'a', body: 'b' } });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(mockWidgetsLoaded).not.toHaveBeenCalled();
});
