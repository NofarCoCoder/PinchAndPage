import { keepSavedTimers, type CookingTimer } from '../timers/timerStore';

const base: CookingTimer = { id: 'a', recipeId: 'r1', recipeTitle: 'Shakshuka', label: 'Step 1', durationMs: 60_000, endsAt: null, remainingMs: 0 };
const now = 10_000_000_000;

describe('keepSavedTimers', () => {
  it('keeps running timers and recently finished ones', () => {
    const kept = keepSavedTimers(
      [
        { ...base, id: 'running', endsAt: now + 60_000 },
        { ...base, id: 'just-rang', finishedAt: now - 5 * 60_000 },
      ],
      now
    );
    expect(kept.map((timer) => timer.id)).toEqual(['running', 'just-rang']);
  });

  it('drops timers that rang long ago, so they do not pop up when cooking next time', () => {
    const kept = keepSavedTimers(
      [
        { ...base, id: 'old-finished', finishedAt: now - 2 * 60 * 60_000 },
        { ...base, id: 'ended-while-closed', endsAt: now - 3 * 60 * 60_000 },
        { ...base, id: 'paused-yesterday', remainingMs: 30_000, pausedAt: now - 30 * 60 * 60_000 },
      ],
      now
    );
    expect(kept).toEqual([]);
  });
});
