import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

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
