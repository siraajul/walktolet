import {
  BricolageGrotesque_500Medium,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/bricolage-grotesque';
import { HindSiliguri_500Medium, HindSiliguri_700Bold } from '@expo-google-fonts/hind-siliguri';
import { LogManager } from '@maplibre/maplibre-react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Fragment } from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { StillFree } from '@/components/still-free';
import { Theme, Type } from '@/constants/design';
import { LanguageProvider, useLanguage } from '@/hooks/use-language';
import { CommunityProvider } from '@/lib/community';
import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

/**
 * MapLibre defaults to logging at `warn`, which floods LogBox with
 * "Request failed ... stream was reset: CANCEL" every time a pan cancels an
 * in-flight tile request. That is normal tile-loading behaviour, not a fault,
 * so only surface genuine errors.
 */
LogManager.setLogLevel('error');

/** A flat opened from a shared link still has the map behind it to go back to. */
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const c = Theme[dark ? 'dark' : 'light'];
  const base = dark ? DarkTheme : DefaultTheme;

  const [loaded, fontError] = useFonts({
    BricolageGrotesque_500Medium,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    HindSiliguri_500Medium,
    HindSiliguri_700Bold,
  });

  // The native splash is still up. A font that fails to load is not a reason
  // to keep someone out of the app, so an error lets the system font through.
  if (!loaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.canvas }}>
      <LanguageProvider>
        <CommunityProvider>
          <StoreProvider>
            <ThemeProvider
              value={{
                ...base,
                colors: {
                  ...base.colors,
                  background: c.canvas,
                  card: c.canvas,
                  text: c.text,
                  border: c.border,
                  primary: c.brandStrong,
                },
              }}>
              {/* Android runs edge-to-edge, so content sits under the status bar.
                  "auto" flips icon colour to contrast with the theme. */}
              <StatusBar style="auto" />
              <RootNavigator />
              <AnimatedSplashOverlay />
            </ThemeProvider>
          </StoreProvider>
        </CommunityProvider>
      </LanguageProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { onboarded } = useStore();
  const { language } = useLanguage();
  const reduced = useReducedMotion();

  /*
   * Which screen comes first depends only on this phone's own record, which is
   * read synchronously. Waiting for the network here meant a slow connection
   * showed a blank screen to someone standing on the street.
   */
  return (
    // Every screen is rebuilt when the language changes: text is looked up as it
    // is drawn, and nothing already on screen would know to look again.
    <Fragment key={language}>
      <StillFree />
      <Stack
        screenOptions={{
          animation: reduced ? 'fade' : 'default',
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerTitleStyle: { fontFamily: Type.label.fontFamily, fontSize: 17 },
        }}>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
        </Stack.Protected>

        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="post" options={{ headerShown: false }} />
          <Stack.Screen name="alerts" options={{ headerShown: false }} />
          {/* Form sheets keep the map visible behind the controls that change it. */}
          <Stack.Screen
            name="search"
            options={{
              presentation: 'formSheet',
              headerShown: false,
              sheetGrabberVisible: true,
              sheetCornerRadius: 26,
              sheetAllowedDetents: [0.65, 1.0],
            }}
          />
          <Stack.Screen
            name="filters"
            options={{
              presentation: 'formSheet',
              headerShown: false,
              sheetGrabberVisible: true,
              sheetCornerRadius: 26,
              sheetAllowedDetents: [0.9],
            }}
          />
          <Stack.Screen
            name="rents"
            options={{
              presentation: 'formSheet',
              headerShown: false,
              sheetGrabberVisible: true,
              sheetCornerRadius: 26,
              sheetAllowedDetents: [0.9],
            }}
          />
          <Stack.Screen
            name="report"
            options={{
              presentation: 'formSheet',
              headerShown: false,
              sheetGrabberVisible: true,
              sheetCornerRadius: 26,
              sheetAllowedDetents: [0.9],
            }}
          />
          <Stack.Screen name="listing/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="snap" options={{ headerShown: false }} />
          <Stack.Screen name="sign/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="anchor" options={{ headerShown: false }} />
          <Stack.Screen name="flatmates" options={{ headerShown: false }} />
          <Stack.Screen name="flatmate" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Screen name="auth" options={{ presentation: 'modal', headerShown: false }} />
      </Stack>
    </Fragment>
  );
}
