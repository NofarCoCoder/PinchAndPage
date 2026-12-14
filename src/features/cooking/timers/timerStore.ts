// Cooking timers. Each timer stores when it ends (not a countdown), so it stays
// right if the app is closed or the phone sleeps; timers are saved on the device
// and come back when the app reopens. A phone notification is scheduled for the
// end time, and the screen shows the alarm when the app is open.
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cancelTimerAlert, ringInApp, scheduleTimerAlert } from './alerts';

export interface CookingTimer {
  id: string;
  recipeId: string;
  recipeTitle: string;
  /** Shown on the timer, e.g. "Step 3". */
  label: string;
  durationMs: number;
  /** When it rings; null while paused or finished. */
  endsAt: number | null;
  /** Time left while paused. */
  remainingMs: number;
  finishedAt?: number;
  /** When it was paused, so a forgotten paused timer can be dropped later. */
  pausedAt?: number;
  notificationId?: string;
}

export interface TimerState {
  timers: CookingTimer[];
  now: number;
}

export interface AlertText {
  title: string;
  body: string;
}

const STORAGE_KEY = 'pinchandpage.timers';
let state: TimerState = { timers: [], now: Date.now() };
const listeners = new Set<() => void>();
let ticker: ReturnType<typeof setInterval> | undefined;
let loaded = false;

function emit(next: TimerState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function persist() {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state.timers)).catch(() => undefined);
}

function update(change: (timers: CookingTimer[]) => CookingTimer[]) {
  emit({ timers: change(state.timers), now: Date.now() });
  persist();
  syncTicker();
}

/** Ticks once a second while a timer runs; marks timers finished when their time comes. */
function tick() {
  const now = Date.now();
  let rang = false;
  const timers = state.timers.map((timer) => {
    if (timer.endsAt !== null && timer.endsAt <= now && !timer.finishedAt) {
      rang = true;
      return { ...timer, endsAt: null, remainingMs: 0, finishedAt: now };
    }
    return timer;
  });
  emit({ timers, now });
  if (rang) {
    ringInApp();
    persist();
  }
  syncTicker();
}

function syncTicker() {
  const running = state.timers.some((timer) => timer.endsAt !== null);
  if (running && !ticker) ticker = setInterval(tick, 1000);
  if (!running && ticker) {
    clearInterval(ticker);
    ticker = undefined;
  }
}

/** Timers worth bringing back: finished ones are dropped after half an hour, paused ones after a day. */
export function keepSavedTimers(saved: CookingTimer[], now: number): CookingTimer[] {
  return saved.filter((timer) => {
    if (timer.finishedAt) return now - timer.finishedAt < 30 * 60_000;
    if (timer.endsAt !== null) return now - timer.endsAt < 30 * 60_000;
    return now - (timer.pausedAt ?? now) < 24 * 60 * 60_000;
  });
}

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]') as CookingTimer[];
    const saved = Array.isArray(raw) ? keepSavedTimers(raw, Date.now()) : [];
    if (Array.isArray(raw) && saved.length !== raw.length) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => undefined);
    }
    if (saved.length && !state.timers.length) {
      emit({ timers: saved, now: Date.now() });
      tick();
    }
  } catch {
    // Start with no timers.
  }
}

let counter = 0;
function newId() {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}`;
}

export const timerStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    void load();
    return () => listeners.delete(listener);
  },
  getState(): TimerState {
    return state;
  },

  async start(input: { recipeId: string; recipeTitle: string; label: string; seconds: number; alert: AlertText }) {
    const durationMs = Math.round(input.seconds * 1000);
    const id = newId();
    update((timers) => [
      ...timers,
      { id, recipeId: input.recipeId, recipeTitle: input.recipeTitle, label: input.label, durationMs, endsAt: Date.now() + durationMs, remainingMs: durationMs },
    ]);
    const notificationId = await scheduleTimerAlert(input.alert.title, input.alert.body, input.seconds);
    if (notificationId) update((timers) => timers.map((timer) => (timer.id === id ? { ...timer, notificationId } : timer)));
    return id;
  },

  pause(id: string) {
    const timer = state.timers.find((item) => item.id === id);
    if (!timer || timer.endsAt === null) return;
    void cancelTimerAlert(timer.notificationId);
    update((timers) =>
      timers.map((item) =>
        item.id === id ? { ...item, remainingMs: Math.max(0, (item.endsAt ?? 0) - Date.now()), endsAt: null, pausedAt: Date.now(), notificationId: undefined } : item
      )
    );
  },

  async resume(id: string, alert: AlertText) {
    const timer = state.timers.find((item) => item.id === id);
    if (!timer || timer.endsAt !== null || timer.finishedAt) return;
    update((timers) => timers.map((item) => (item.id === id ? { ...item, endsAt: Date.now() + item.remainingMs } : item)));
    const notificationId = await scheduleTimerAlert(alert.title, alert.body, timer.remainingMs / 1000);
    if (notificationId) update((timers) => timers.map((item) => (item.id === id ? { ...item, notificationId } : item)));
  },

  /** Adds a minute (also brings a finished timer back for one more minute). */
  async addMinute(id: string, alert: AlertText) {
    const timer = state.timers.find((item) => item.id === id);
    if (!timer) return;
    void cancelTimerAlert(timer.notificationId);
    const now = Date.now();
    const left = timer.finishedAt ? 0 : timer.endsAt !== null ? timer.endsAt - now : timer.remainingMs;
    const remaining = Math.max(0, left) + 60_000;
    const running = timer.endsAt !== null || Boolean(timer.finishedAt);
    update((timers) =>
      timers.map((item) =>
        item.id === id
          ? { ...item, finishedAt: undefined, notificationId: undefined, remainingMs: remaining, endsAt: running ? now + remaining : null, durationMs: item.durationMs + 60_000 }
          : item
      )
    );
    if (running) {
      const notificationId = await scheduleTimerAlert(alert.title, alert.body, remaining / 1000);
      if (notificationId) update((timers) => timers.map((item) => (item.id === id ? { ...item, notificationId } : item)));
    }
  },

  /** Stops and removes a timer (also used to dismiss one that has rung). */
  remove(id: string) {
    const timer = state.timers.find((item) => item.id === id);
    if (timer?.endsAt !== null) void cancelTimerAlert(timer?.notificationId);
    update((timers) => timers.filter((item) => item.id !== id));
  },
};

/** Live timers, re-rendering every second while one runs. */
export function useTimers(): TimerState {
  return useSyncExternalStore(timerStore.subscribe, timerStore.getState, timerStore.getState);
}

/** Milliseconds left on a timer at `now`. */
export function remainingOf(timer: CookingTimer, now: number): number {
  if (timer.finishedAt) return 0;
  if (timer.endsAt === null) return timer.remainingMs;
  return Math.max(0, timer.endsAt - now);
}
