import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

const STREET = require('@/assets/art/street.webp');
const RICKSHAW = require('@/assets/art/rickshaw.webp');

/** The picture's own shape, and how much wider than the phone it is drawn. */
const SHAPE = 1165 / 1680;
const SPREAD = 1.3;
const ROAD = 34;

/** Slows to a stop the way somebody pedalling would. */
const ARRIVE = { duration: 2200, easing: Easing.bezier(0.23, 1, 0.32, 1) };

/**
 * The website's Dhaka street, cropped to the low houses in the middle so the
 * sign has open sky above it. The rickshaw rides in once and stops.
 */
export function PaintedStreet({ width }: { width: number }) {
  const reduced = useReducedMotion();
  const ride = Math.min(width * 0.42, 240);
  const stop = width * 0.07;
  const x = useSharedValue(reduced ? stop : -ride);

  useEffect(() => {
    if (!reduced) x.set(withDelay(500, withTiming(stop, ARRIVE)));
  }, [reduced, stop, x]);

  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View style={{ width }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Image
        source={STREET}
        style={{ width: width * SPREAD, height: width * SPREAD * SHAPE, marginLeft: (width * (1 - SPREAD)) / 2 }}
      />
      <View style={styles.road} />
      <Animated.View style={[styles.rickshaw, animated]}>
        <Image source={RICKSHAW} style={{ width: ride, height: ride * (461 / 620) }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  road: { height: ROAD, marginTop: -2, backgroundColor: '#1E5A5C' },
  rickshaw: { position: 'absolute', left: 0, bottom: 6 },
});
