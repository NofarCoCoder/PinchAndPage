/* eslint-disable @typescript-eslint/no-require-imports -- modules are loaded after Platform is switched */
// An iPhone without Live Activities (Expo Go, an older build) still shows a
// running timer on the lock screen: a quiet notification with the end time.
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
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireOptionalNativeModule: jest.fn((name: string) => (name === 'ExpoNotificationScheduler' ? {} : null)),
}));
const mockSchedule = jest.fn(async () => 'id');
const mockDismiss = jest.fn(async () => undefined);
const mockCancel = jest.fn(async () => undefined);
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: mockSchedule,
  dismissNotificationAsync: mockDismiss,
  cancelScheduledNotificationAsync: mockCancel,
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { LOW: 2 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
}));

it('shows a quiet "ready at" notification, then removes it when the timer is stopped', async () => {
  const { Platform } = require('react-native');
  Platform.OS = 'ios';
  const { startLockScreenTimers } = require('../timers/lockScreen') as typeof import('../timers/lockScreen');
  const { timerStore } = require('../timers/timerStore') as typeof import('../timers/timerStore');
  startLockScreenTimers();
  await new Promise((resolve) => setTimeout(resolve, 0));
  const timer = await timerStore.start({ recipeId: 'r', recipeTitle: 'Cake', label: 'Step 1', seconds: 600, alert: { title: 'a', body: 'b' } });
  await new Promise((resolve) => setTimeout(resolve, 10));

  expect(mockSchedule).toHaveBeenCalledWith(
    expect.objectContaining({
      identifier: expect.stringMatching(/^timer-live-/),
      content: expect.objectContaining({ title: 'Step 1, Cake', interruptionLevel: 'passive', sound: false }),
      trigger: null,
    })
  );

  timerStore.remove(typeof timer === 'string' ? timer : timerStore.getState().timers[0].id);
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(mockDismiss).toHaveBeenCalled();
});
