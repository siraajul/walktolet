import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Whether location is already allowed. Checks, and never asks.
 *
 * Mounting MapLibre's `UserLocation` starts tracking, which on iOS raises the
 * system prompt by itself. Someone who has just said "not now" must not be
 * asked again a second later, so the dot waits for this.
 */
export function useLocationAllowed(): [allowed: boolean, recheck: () => void] {
  const [allowed, setAllowed] = useState(false);

  const recheck = useCallback(() => {
    Location.getForegroundPermissionsAsync()
      .then((permission) => setAllowed(permission.granted))
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      recheck();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') recheck();
      });
      return () => subscription.remove();
    }, [recheck])
  );

  return [allowed, recheck];
}
