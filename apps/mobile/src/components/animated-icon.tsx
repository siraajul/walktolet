import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SWING, Timing } from '@/constants/motion';

/**
 * Takes over from the native splash without a visible seam.
 *
 * Same colour, same mark, same size as the native one, so the only thing the
 * eye sees is the board getting knocked and the app appearing behind it.
 */
export function AnimatedSplashOverlay() {
  const dark = useColorScheme() === 'dark';
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const angle = useSharedValue(0);
  const gone = useSharedValue(0);

  const mark = useAnimatedStyle(() => ({
    transform: [{ rotate: `${angle.get()}deg` }, { scale: 1 + gone.get() * 0.12 }],
  }));
  const overlay = useAnimatedStyle(() => ({ opacity: 1 - gone.get() }));

  if (!visible) return null;

  const leave = () => {
    if (!reduced) {
      angle.set(withSequence(withTiming(-9, Timing.quick), withSpring(0, SWING)));
    }
    gone.set(
      withDelay(
        reduced ? 0 : 420,
        withTiming(1, Timing.base, (finished) => {
          if (finished) scheduleOnRN(setVisible, false);
        })
      )
    );
  };

  return (
    <Animated.View
      pointerEvents="none"
      onLayout={() => {
        SplashScreen.hideAsync().finally(leave);
      }}
      style={[styles.overlay, { backgroundColor: dark ? '#12110D' : '#FFC91F' }, overlay]}>
      <Animated.View style={[styles.mark, mark]}>
        <Image
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          source={
            dark
              ? require('@/assets/images/splash-icon-dark.png')
              : require('@/assets/images/splash-icon.png')
          }
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  // Pivot sits on the nail, about a fifth of the way down the artwork.
  mark: { width: 180, height: 180, transformOrigin: '50% 22%' },
});
