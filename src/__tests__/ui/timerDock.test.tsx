/** Cooking timers only appear once you start one, and only for the recipe you're cooking. */
import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { TimerDock } from '@/features/cooking/components/TimerDock';
import { timerStore } from '@/features/cooking/timers/timerStore';

jest.mock('@/features/cooking/timers/alerts', () => ({
  scheduleTimerAlert: jest.fn(async () => undefined),
  cancelTimerAlert: jest.fn(async () => undefined),
  ringInApp: jest.fn(),
}));

const alertFor = () => ({ title: 'Time is up', body: 'Step 1' });

afterEach(() => {
  for (const timer of timerStore.getState().timers) timerStore.remove(timer.id);
  jest.clearAllTimers();
});

describe('TimerDock', () => {
  it('shows nothing until a timer is started', async () => {
    await render(<TimerDock recipeId="shakshuka" alertFor={alertFor} />);
    expect(screen.queryByTestId('timer-dock')).toBeNull();
  });

  it('shows the timer you start, with a way to stop it', async () => {
    await render(<TimerDock recipeId="shakshuka" alertFor={alertFor} />);
    await act(async () => {
      await timerStore.start({ recipeId: 'shakshuka', recipeTitle: 'Shakshuka', label: 'Step 2', seconds: 600, alert: alertFor() });
    });
    expect(screen.getByTestId('timer-dock')).toBeTruthy();
    expect(screen.getByText('Step 2')).toBeTruthy();
    expect(screen.getByTestId('timer-stop')).toBeTruthy();
  });

  it("leaves out another recipe's timers", async () => {
    await act(async () => {
      await timerStore.start({ recipeId: 'rugelach', recipeTitle: 'Rugelach', label: 'Step 4', seconds: 900, alert: alertFor() });
    });
    await render(<TimerDock recipeId="shakshuka" alertFor={alertFor} />);
    expect(screen.queryByTestId('timer-dock')).toBeNull();
  });
});
