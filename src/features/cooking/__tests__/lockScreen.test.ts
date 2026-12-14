/* eslint-disable @typescript-eslint/no-require-imports -- modules are loaded after Platform is switched */
import type { CookingTimer } from '../timers/timerStore';

// jest.mock calls are hoisted above the imports.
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
const mockNotifications = {
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  dismissNotificationAsync: jest.fn(async () => undefined),
  AndroidImportance: { LOW: 2 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
};
jest.mock('expo-notifications', () => mockNotifications);

const timer = (over: Partial<CookingTimer>): CookingTimer =>
  ({ id: 't', recipeId: 'r1', recipeTitle: 'Shakshuka', label: 'Step 2', durationMs: 60_000, endsAt: null, remainingMs: 60_000, ...over }) as CookingTimer;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('lock-screen timer times', () => {
  const { lockScreenTimer } = require('../timers/lockScreen') as typeof import('../timers/lockScreen');

  it('counts from start to the ring time while running', () => {
    expect(lockScreenTimer(timer({ endsAt: 200_000 }), 0)).toEqual({ start: 140_000, end: 200_000, pausedAt: 0, done: false });
  });

  it('freezes a paused timer at the time that was left', () => {
    const times = lockScreenTimer(timer({ endsAt: null, remainingMs: 15_000 }), 500_000);
    expect(times).toEqual({ start: 455_000, end: 515_000, pausedAt: 500_000, done: false });
    expect(times.end - times.pausedAt).toBe(15_000);
  });

  it('is done once the timer has rung', () => {
    expect(lockScreenTimer(timer({ finishedAt: 900_000 }), 0)).toMatchObject({ end: 900_000, done: true });
  });
});

describe('Android pinned notification', () => {
  let store: typeof import('../timers/timerStore').timerStore;

  beforeAll(async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'nextTick', 'setImmediate'] });
    const { Platform } = require('react-native');
    Platform.OS = 'android';
    store = (require('../timers/timerStore') as typeof import('../timers/timerStore')).timerStore;
    (require('../timers/lockScreen') as typeof import('../timers/lockScreen')).startLockScreenTimers();
    await flush();
  });

  const shownBodies = () =>
    mockNotifications.scheduleNotificationAsync.mock.calls.map(
      (call) => (call as unknown as [{ content: { body: string; sticky: boolean } }])[0].content
    );

  it('pins a "ready at" notice when a timer starts and keeps it quiet on each tick', async () => {
    const alert = { title: 'Done', body: 'Done' };
    const id = await store.start({ recipeId: 'r1', recipeTitle: 'Shakshuka', label: 'Step 2', seconds: 300, alert });
    await flush();
    expect(shownBodies()).toHaveLength(1);
    expect(shownBodies()[0].body).toMatch(/^Ready at /);
    expect(shownBodies()[0].sticky).toBe(true);

    jest.advanceTimersByTime(3000); // the store ticks every second
    await flush();
    expect(shownBodies()).toHaveLength(1);

    store.pause(id);
    await flush();
    expect(shownBodies()).toHaveLength(2);
    expect(shownBodies()[1].body).toMatch(/^Paused, \d:\d\d left$/);

    store.remove(id);
    await flush();
    expect(mockNotifications.dismissNotificationAsync).toHaveBeenCalledWith(`timer-live-${id}`);
  });
});
