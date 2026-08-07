import * as Linking from 'expo-linking';
import { Alert } from 'react-native';

/**
 * Hands off navigation to Google Maps.
 *
 * The in-app map is OpenStreetMap (via MapLibre) because it is free to serve
 * and free to style, but OSM has no routing engine attached — and in Dhaka
 * people trust Google's traffic data. The universal `https` link opens the
 * Google Maps app when installed and falls back to the browser when not, on
 * both platforms, so no URL-scheme probing or Info.plist entries are needed.
 */
export async function openDirections(
  lat: number,
  lng: number,
  mode: 'walking' | 'driving' = 'walking'
): Promise<void> {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`;

  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Could not open Google Maps', 'No app available to handle directions.');
  }
}

/** Dhaka to-let signs list a phone number — calling is the primary contact path. */
export async function callOwner(phone: string): Promise<void> {
  try {
    await Linking.openURL(`tel:${phone}`);
  } catch {
    Alert.alert('Could not start call', phone);
  }
}
