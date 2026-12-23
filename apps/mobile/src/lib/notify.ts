import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { t } from '@/lib/i18n';

/**
 * Local notifications for to-let alerts.
 *
 * These fire on-device the moment a matching listing is posted. Once there is
 * a backend, the same payload comes from a push server instead — the matching
 * logic in `alerts.ts` is deliberately server-portable.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/** Whether alerts can reach this phone right now. Never prompts. */
export async function notificationsAllowed(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

export async function setupAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync('to-let-alerts', {
    name: 'To-let alerts',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export async function notifyNow(title: string, body: string, data?: Record<string, string>) {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data },
    // null trigger = deliver immediately.
    trigger: null,
  });
}

/** What an owner can answer without opening anything. */
export const ANSWER = { free: 'stillFree', rented: 'rented' } as const;
const CATEGORY = 'availability';
const PREFIX = 'still-free:';

let latest = 0;

/**
 * Replaces every waiting "Still free?" with a fresh set. Never prompts: the
 * owner is asked for permission from their flats, where the reason is on screen.
 */
export async function scheduleStillFree(plan: { id: string; title: string; at: number }[]): Promise<void> {
  const run = ++latest;
  if (!(await notificationsAllowed())) return;
  await setupAndroidChannel();
  // Both answers open the app: the server has to hear them, and a phone that
  // is asleep in a pocket may not get the message out.
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ANSWER.free, buttonTitle: t('Still free'), options: { opensAppToForeground: true } },
    { identifier: ANSWER.rented, buttonTitle: t('It’s rented'), options: { opensAppToForeground: true } },
  ]);

  for (const waiting of await Notifications.getAllScheduledNotificationsAsync()) {
    if (waiting.identifier.startsWith(PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(waiting.identifier);
    }
  }
  for (const { id, title, at } of plan) {
    // A newer list arrived while this one was being written.
    if (run !== latest) return;
    await Notifications.scheduleNotificationAsync({
      identifier: PREFIX + id,
      content: {
        title: t('Is it still free?'),
        body: t('Renters want to know about “{title}”. One tap tells them.', { title }),
        data: { listingId: id },
        categoryIdentifier: CATEGORY,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: 'to-let-alerts',
      },
    });
  }
}
