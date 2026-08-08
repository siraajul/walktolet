import { LogManager } from '@maplibre/maplibre-react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

/**
 * MapLibre defaults to logging at `warn`, which floods LogBox with
 * "Request failed ... stream was reset: CANCEL" every time a pan cancels an
 * in-flight tile request. That is normal tile-loading behaviour, not a fault,
 * so only surface genuine errors.
 */
LogManager.setLogLevel('error');

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <StoreProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay />
        {/* Android runs edge-to-edge, so content sits under the status bar.
            "auto" flips icon colour to contrast with the theme. */}
        <StatusBar style="auto" />
        <RootNavigator />
      </ThemeProvider>
    </StoreProvider>
  );
}

function RootNavigator() {
  const { ready, onboarded } = useStore();
  const segments = useSegments();
  const router = useRouter();

  /**
   * First run sends people to onboarding. Waiting for `ready` matters: routing
   * before the store hydrates would bounce returning users through onboarding
   * again on every cold start.
   */
  useEffect(() => {
    if (!ready) return;

    const onOnboarding = segments[0] === 'onboarding';


    if (!onboarded && !onOnboarding) {
      router.replace('/onboarding');
    } else if (onboarded && onOnboarding) {
      router.replace('/(tabs)');
    }
  }, [ready, onboarded, segments, router]);

  /*
   * Nothing renders until the store knows whether this is a first run.
   * Otherwise the map mounts, the effect below fires, and a new user watches
   * the app they have never used flash past on the way to onboarding — the
   * first thing it ever shows them is a glitch. The splash overlay is still
   * painted over this, so the wait is not a blank screen.
   */
  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        // Native stack animations, so a push is driven by the platform rather
        // than by JavaScript — the transition stays smooth even when the
        // arriving screen is busy fetching.
        animation: 'slide_from_right',
        animationDuration: 260,
        gestureEnabled: true,
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
      {/* Onboarding fades: it is the first thing on screen, and sliding it in
          from the side implies it was pushed from somewhere. */}
      <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="auth" options={{ presentation: 'modal', headerShown: false }} />
      <Stack.Screen name="post" options={{ title: 'Post a to-let' }} />
      <Stack.Screen name="alerts" options={{ title: 'Alert me about this area' }} />
      {/* Form sheet keeps the map visible behind the search, which a pushed
          screen or a full modal would hide. */}
      <Stack.Screen
        name="search"
        options={{
          presentation: 'formSheet',
          headerShown: false,
          sheetGrabberVisible: true,
          sheetAllowedDetents: [0.6, 1.0],
        }}
      />
      {/* The detail screen rises from below: it is a closer look at the card
          just tapped in the rail, not a sideways move to somewhere else. */}
      <Stack.Screen
        name="listing/[id]"
        options={{ title: 'Listing', animation: 'slide_from_bottom' }}
      />
    </Stack>
  );
}
