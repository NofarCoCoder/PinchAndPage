import { dueAtFor, PHOTO_DELAY_MS } from '../photoReminder/photoReminder';
import type { CookingTimer } from '../timers/timerStore';

// jest.mock calls are hoisted above the imports.
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../timers/alerts', () => ({ scheduleTimerAlert: jest.fn(), cancelTimerAlert: jest.fn(), ringInApp: jest.fn() }));

const reminder = { recipeId: 'r1', recipeTitle: 'Shakshuka', bookId: 'b1', finishedAt: 1_000_000 };
const timer = (over: Partial<CookingTimer>): CookingTimer =>
  ({ id: 't', recipeId: 'r1', recipeTitle: 'Shakshuka', label: 'Step 2', durationMs: 60_000, endsAt: null, remainingMs: 60_000, ...over }) as CookingTimer;

describe('photo reminder timing', () => {
  it('is due 10 minutes after finishing when no timers are running', () => {
    expect(dueAtFor(reminder, [])).toBe(reminder.finishedAt + PHOTO_DELAY_MS);
  });

  it('waits for the last running timer of the recipe', () => {
    const later = reminder.finishedAt + 25 * 60_000;
    expect(dueAtFor(reminder, [timer({ endsAt: later })])).toBe(later + PHOTO_DELAY_MS);
  });

  it('ignores finished timers and other recipes', () => {
    const timers = [
      timer({ endsAt: null, finishedAt: reminder.finishedAt - 5 }),
      timer({ recipeId: 'other', endsAt: reminder.finishedAt + 99 * 60_000 }),
    ];
    expect(dueAtFor(reminder, timers)).toBe(reminder.finishedAt + PHOTO_DELAY_MS);
  });

  it('is not due while a timer for the recipe is paused', () => {
    expect(dueAtFor(reminder, [timer({ endsAt: null, remainingMs: 30_000 })])).toBeNull();
  });
});
