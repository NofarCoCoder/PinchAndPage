// Running timers outside the app.
//  * iPhone: a Live Activity (TimerActivity) on the lock screen and in the
//    Dynamic Island. iOS counts down by itself; it is updated only when a timer
//    is paused, resumed, extended, finishes or is removed.
//  * Android: a pinned notification in the shade and on the lock screen,
//    "Step 3, Shakshuka: Ready at 14:35", updated the same way.
//  * iPhone without Live Activities (Expo Go, an older build, or Live
//    Activities turned off): the same "Ready at 14:35" as a quiet notification
//    on the lock screen, replaced when the timer changes and removed when it ends.
import { Platform } from 'react-native';
import i18n from '@/i18n';
import type * as NotificationsModule from 'expo-notifications';
import type { LiveActivity } from 'expo-widgets';
import { hasNativeModule } from '@/lib/nativeModules';
import { timerStore, type CookingTimer } from './timerStore';
import type { TimerActivityProps } from './TimerActivity';

type Notifications = typeof NotificationsModule;
type ActivityModule = typeof import('./TimerActivity');
type WidgetsModule = typeof import('expo-widgets');

const LIVE_CHANNEL = 'cooking-timers-live';

/** What the lock screen should show for a timer, worked out from the timer alone. */
export interface LockScreenTimer {
  start: number;
  end: number;
  /** 0 while running. */
  pausedAt: number;
  done: boolean;
}

/**
 * The window's times for a timer. `pausedAt` is when the app first saw it
 * paused, so a paused timer shows the time that was left, frozen.
 */
export function lockScreenTimer(timer: CookingTimer, pausedAt: number): LockScreenTimer {
  if (timer.finishedAt) {
    return { start: timer.finishedAt - timer.durationMs, end: timer.finishedAt, pausedAt: 0, done: true };
  }
  if (timer.endsAt === null) {
    const end = pausedAt + timer.remainingMs;
    return { start: end - timer.durationMs, end, pausedAt, done: false };
  }
  return { start: timer.endsAt - timer.durationMs, end: timer.endsAt, pausedAt: 0, done: false };
}

/** Changes that need the lock screen updated; the store also emits every second while timers run. */
function changeKey(timer: CookingTimer): string {
  return [timer.endsAt, timer.endsAt === null ? timer.remainingMs : '', timer.finishedAt ?? '', timer.label, timer.recipeTitle].join('|');
}

function clockText(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// iPhone: Live Activities

let activityModule: ActivityModule | null | undefined;
let widgetsModule: WidgetsModule | null | undefined;

function loadActivities(): { activity: ActivityModule; widgets: WidgetsModule } | null {
  if (Platform.OS !== 'ios') return null;
  if (activityModule === undefined && !hasNativeModule('ExpoWidgets')) {
    activityModule = null;
    widgetsModule = null;
  }
  if (activityModule === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- native module; may be missing in an older build
      widgetsModule = require('expo-widgets') as WidgetsModule;
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      activityModule = require('./TimerActivity') as ActivityModule;
    } catch {
      activityModule = null;
      widgetsModule = null;
    }
  }
  return activityModule && widgetsModule ? { activity: activityModule, widgets: widgetsModule } : null;
}

const activities = new Map<string, LiveActivity<TimerActivityProps>>();

function activityProps(timer: CookingTimer, times: LockScreenTimer): TimerActivityProps {
  return {
    recipe: timer.recipeTitle,
    label: timer.label,
    start: times.start,
    end: times.end,
    pausedAt: times.pausedAt,
    doneText: i18n.t('timer.live.done'),
    pausedText: i18n.t('timer.live.paused'),
  };
}

async function showActivity(timer: CookingTimer, times: LockScreenTimer) {
  const modules = loadActivities();
  if (!modules) return;
  const props = activityProps(timer, times);
  // Shown as "time's up" once this passes (iOS marks the activity stale), even if the app is asleep.
  const staleDate = new Date(times.done ? Date.now() - 1000 : times.pausedAt ? times.end + 365 * 864e5 : times.end);
  try {
    const existing = activities.get(timer.id);
    if (existing) {
      await existing.update(props, staleDate);
    } else {
      const created = modules.activity.TimerActivity.start(props, `pinchandpage://cook/${timer.recipeId}`, staleDate);
      activities.set(timer.id, created);
    }
  } catch {
    // Live Activities turned off for the app, or too many running.
  }
}

async function endActivity(timerId: string) {
  const activity = activities.get(timerId);
  if (!activity) return;
  activities.delete(timerId);
  try {
    await activity.end('immediate');
  } catch {
    // Already gone.
  }
}

/** Activities left from before the app restarted; they are replaced by fresh ones. */
async function endLeftoverActivities() {
  const modules = loadActivities();
  if (!modules) return;
  try {
    const leftovers = modules.activity.TimerActivity.getInstances();
    await Promise.all(leftovers.map((activity) => activity.end('immediate').catch(() => undefined)));
  } catch {
    // Nothing to clean up.
  }
}

/** True when this iPhone build can show Live Activities. */
function hasLiveActivities(): boolean {
  return loadActivities() !== null;
}

// ---------------------------------------------------------------------------
// Android, and iPhones without Live Activities: a notification

let notifications: Notifications | null | undefined;
let channelReady: Promise<void> | undefined;

function loadNotifications(): Notifications | null {
  if (Platform.OS === 'ios' && hasLiveActivities()) return null;
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;
  if (notifications === undefined && !hasNativeModule('ExpoNotificationScheduler')) notifications = null;
  if (notifications === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- native module; may be missing in an older build
      notifications = require('expo-notifications') as Notifications;
    } catch {
      notifications = null;
    }
  }
  return notifications;
}

async function showPinned(timer: CookingTimer, times: LockScreenTimer) {
  const module = loadNotifications();
  if (!module) return;
  // On iPhone the "time's up" alert is its own notification, so this one simply goes.
  if (Platform.OS === 'ios' && times.done) {
    await hidePinned(timer.id);
    return;
  }
  channelReady ??= module
    .setNotificationChannelAsync(LIVE_CHANNEL, {
      name: i18n.t('timer.live.channel'),
      importance: module.AndroidImportance.LOW, // Quiet: the "time's up" alert rings separately.
      lockscreenVisibility: module.AndroidNotificationVisibility.PUBLIC,
      showBadge: false,
    })
    .then(() => undefined)
    .catch(() => undefined);
  await channelReady;
  const time = new Date(times.end).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
  const body = times.done
    ? i18n.t('timer.live.done')
    : times.pausedAt
      ? i18n.t('timer.live.pausedLeft', { time: clockText(times.end - times.pausedAt) })
      : i18n.t('timer.live.readyAt', { time });
  try {
    await module.scheduleNotificationAsync({
      identifier: `timer-live-${timer.id}`,
      content: {
        title: `${timer.label}, ${timer.recipeTitle}`,
        body,
        sticky: !times.done,
        autoDismiss: false,
        // iPhone: shown on the lock screen without a sound or a buzz.
        interruptionLevel: 'passive',
        sound: false,
        data: { url: `pinchandpage://cook/${timer.recipeId}` },
      },
      trigger: Platform.OS === 'android' ? { channelId: LIVE_CHANNEL } : null,
    });
  } catch {
    // Notifications not allowed.
  }
}

async function hidePinned(timerId: string) {
  const module = loadNotifications();
  if (!module) return;
  try {
    await module.dismissNotificationAsync(`timer-live-${timerId}`);
    if (Platform.OS === 'ios') await module.cancelScheduledNotificationAsync(`timer-live-${timerId}`);
  } catch {
    // Already gone.
  }
}

// ---------------------------------------------------------------------------

const shown = new Map<string, string>(); // timer id → change key
const pausedSince = new Map<string, number>();
let started = false;

function sync() {
  const timers = timerStore.getState().timers;
  const ids = new Set(timers.map((timer) => timer.id));
  for (const timer of timers) {
    if (timer.endsAt === null && !timer.finishedAt) {
      if (!pausedSince.has(timer.id)) pausedSince.set(timer.id, Date.now());
    } else {
      pausedSince.delete(timer.id);
    }
    const key = changeKey(timer);
    if (shown.get(timer.id) === key) continue;
    shown.set(timer.id, key);
    const times = lockScreenTimer(timer, pausedSince.get(timer.id) ?? Date.now());
    void showActivity(timer, times);
    void showPinned(timer, times);
  }
  for (const id of [...shown.keys()]) {
    if (ids.has(id)) continue;
    shown.delete(id);
    pausedSince.delete(id);
    void endActivity(id);
    void hidePinned(id);
  }
}

/** Mirrors running timers to the lock screen. Called once, from the root layout. */
export function startLockScreenTimers(): void {
  if (started || Platform.OS === 'web') return;
  started = true;
  void endLeftoverActivities().finally(() => {
    timerStore.subscribe(sync);
    sync();
  });
}
