// "Take a photo of what you made": 10 minutes after someone finishes cooking and
// every timer for that recipe has ended. Kept on the phone so it survives a
// restart, with a phone notification for when the app is closed.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { cancelTimerAlert, scheduleTimerAlert } from '../timers/alerts';
import { timerStore, type CookingTimer } from '../timers/timerStore';

export const PHOTO_DELAY_MS = 10 * 60 * 1000;
const STORAGE_KEY = 'pinchandpage.photoReminder';

export interface PhotoReminder {
  recipeId: string;
  recipeTitle: string;
  bookId: string;
  finishedAt: number;
  notificationId?: string;
}

export interface ReminderText {
  title: string;
  body: string;
}

let reminder: PhotoReminder | null = null;
let text: ReminderText | null = null;
const listeners = new Set<() => void>();
let loaded = false;

function emit() {
  listeners.forEach((listener) => listener());
}

function persist() {
  const value = reminder ? JSON.stringify(reminder) : null;
  (value ? AsyncStorage.setItem(STORAGE_KEY, value) : AsyncStorage.removeItem(STORAGE_KEY)).catch(() => undefined);
}

/**
 * When the reminder is due: 10 minutes after the later of finishing and the
 * last timer ending. A paused or unfinished timer pushes it to after that
 * timer; null while a timer for the recipe is paused (it has no end yet).
 */
export function dueAtFor(item: PhotoReminder, timers: CookingTimer[]): number | null {
  let last = item.finishedAt;
  for (const timer of timers) {
    if (timer.recipeId !== item.recipeId || timer.finishedAt) continue;
    if (timer.endsAt === null) return null;
    last = Math.max(last, timer.endsAt);
  }
  return last + PHOTO_DELAY_MS;
}

let scheduledDue: number | null | undefined;

async function reschedule() {
  const current = reminder;
  if (!current) return;
  const due = dueAtFor(current, timerStore.getState().timers);
  // The timer store emits every second while a timer runs; only act on a change.
  if (due === scheduledDue) return;
  scheduledDue = due;
  await cancelTimerAlert(current.notificationId);
  let notificationId: string | undefined;
  if (due !== null && text) notificationId = await scheduleTimerAlert(text.title, text.body, (due - Date.now()) / 1000);
  // Ignore results for a reminder that has since been replaced or cleared.
  if (reminder !== current) {
    void cancelTimerAlert(notificationId);
    return;
  }
  reminder = { ...current, notificationId };
  persist();
}

timerStore.subscribe(() => {
  if (reminder) void reschedule();
});

export const photoReminderStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    if (!loaded) {
      loaded = true;
      AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          if (raw && !reminder) {
            reminder = JSON.parse(raw) as PhotoReminder;
            emit();
          }
        })
        .catch(() => undefined);
    }
    return () => {
      listeners.delete(listener);
    };
  },
  get(): PhotoReminder | null {
    return reminder;
  },
  /** Called when someone taps Finish. The text is for the phone notification. */
  start(input: Omit<PhotoReminder, 'finishedAt' | 'notificationId'>, notification: ReminderText) {
    if (reminder) void cancelTimerAlert(reminder.notificationId);
    text = notification;
    scheduledDue = undefined;
    reminder = { ...input, finishedAt: Date.now() };
    persist();
    emit();
    void reschedule();
  },
  /** The photo was added, or the person said no thanks. */
  clear() {
    if (reminder) void cancelTimerAlert(reminder.notificationId);
    reminder = null;
    scheduledDue = undefined;
    persist();
    emit();
  },
};

export function usePhotoReminder(): PhotoReminder | null {
  return useSyncExternalStore(photoReminderStore.subscribe, photoReminderStore.get, photoReminderStore.get);
}
