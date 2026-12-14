// What happens when a cooking timer ends: a phone notification (so it rings even
// when the app is closed or the phone is locked), a vibration, and on the web a
// short chime. expo-notifications needs a native build that includes it; with an
// older build the app still times and shows the alarm on screen.
import { hasNativeModule } from '@/lib/nativeModules';
import { Platform, Vibration } from 'react-native';
import type * as NotificationsModule from 'expo-notifications';

type Notifications = typeof NotificationsModule;

const CHANNEL_ID = 'cooking-timers';
let notifications: Notifications | null | undefined;
let permission: Promise<boolean> | undefined;

function load(): Notifications | null {
  if (notifications !== undefined) return notifications;
  if (Platform.OS === 'web' || !hasNativeModule('ExpoNotificationScheduler')) return (notifications = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module
    const module = require('expo-notifications') as Notifications;
    module.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    notifications = module;
  } catch {
    notifications = null;
  }
  return notifications;
}

async function ensurePermission(module: Notifications): Promise<boolean> {
  permission ??= (async () => {
    try {
      if (Platform.OS === 'android') {
        await module.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Cooking timers',
          importance: module.AndroidImportance.HIGH,
          sound: 'default',
          vibrationPattern: [0, 400, 250, 400],
        });
      }
      const current = await module.getPermissionsAsync();
      if (current.granted) return true;
      const asked = await module.requestPermissionsAsync();
      return asked.granted;
    } catch {
      return false;
    }
  })();
  return permission;
}

/** Schedules the "time's up" notification; returns its id so it can be cancelled. */
export async function scheduleTimerAlert(title: string, body: string, seconds: number): Promise<string | undefined> {
  const module = load();
  if (!module || seconds < 1) return undefined;
  if (!(await ensurePermission(module))) return undefined;
  try {
    return await module.scheduleNotificationAsync({
      content: { title, body, sound: 'default' },
      trigger: {
        type: module.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    return undefined;
  }
}

export async function cancelTimerAlert(id: string | undefined): Promise<void> {
  const module = load();
  if (!module || !id) return;
  try {
    await module.cancelScheduledNotificationAsync(id);
  } catch {
    // Already delivered or gone.
  }
}

/** In-app signal when a timer ends while the app is open. */
export function ringInApp(): void {
  if (Platform.OS === 'web') {
    chime();
    return;
  }
  Vibration.vibrate([0, 400, 250, 400, 250, 400]);
}

function chime(): void {
  try {
    const AudioContextClass =
      (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
      (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    [0, 0.35, 0.7].forEach((offset) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, context.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.3, context.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + offset + 0.3);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(context.currentTime + offset);
      oscillator.stop(context.currentTime + offset + 0.32);
    });
  } catch {
    // No audio available.
  }
}
