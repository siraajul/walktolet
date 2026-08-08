import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Radius, Space, Type, useTheme } from '@/constants/design';
import { Spring, Timing } from '@/constants/motion';

/**
 * The moment a listing goes live.
 *
 * Publishing is the single hardest thing this app asks anyone to do — an owner
 * has walked to their gate, dropped a pin and filled a form — and the old
 * reward for it was a system alert. This is the payoff: a mark that punches
 * in, confetti that falls, and a success haptic.
 *
 * Built from Reanimated rather than Lottie deliberately. A Lottie confetti
 * would mean bundling a third-party JSON whose licence I cannot verify, and
 * hand-authoring the format is not something I can check renders correctly
 * without eyes on a device. This uses the same particle language as the save
 * star, so the two celebrations feel like the same app.
 */

const { width: SCREEN } = Dimensions.get('window');

/** Confetti: fixed so it is deterministic and testable, varied so it is not a grid. */
const CONFETTI = [
  { x: -0.34, delay: 0, spin: 220, hue: 'brand' },
  { x: -0.19, delay: 90, spin: -180, hue: 'accent' },
  { x: -0.06, delay: 40, spin: 300, hue: 'violet' },
  { x: 0.08, delay: 130, spin: -260, hue: 'sky' },
  { x: 0.22, delay: 60, spin: 200, hue: 'accent' },
  { x: 0.36, delay: 160, spin: -300, hue: 'brand' },
  { x: -0.27, delay: 200, spin: 140, hue: 'sky' },
  { x: 0.3, delay: 20, spin: -220, hue: 'violet' },
] as const;

export function Celebration({
  title,
  subtitle,
  onDone,
}: {
  title: string;
  subtitle: string;
  /** Fired once the animation has played, so the caller can move on. */
  onDone?: () => void;
}) {
  const c = useTheme();

  const mark = useSharedValue(0);
  const fall = useSharedValue(0);
  const copy = useSharedValue(0);

  useEffect(() => {
    mark.value = withSequence(
      withTiming(0, { duration: 1 }),
      withSpring(1, Spring.pop)
    );
    fall.value = withDelay(120, withTiming(1, { duration: 1100 }));
    copy.value = withDelay(220, withTiming(1, Timing.base));

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    const timer = setTimeout(() => onDone?.(), 1500);
    return () => clearTimeout(timer);
  }, [mark, fall, copy, onDone]);

  const markStyle = useAnimatedStyle(() => ({
    transform: [{ scale: mark.value }],
    opacity: mark.value > 0 ? 1 : 0,
  }));

  const copyStyle = useAnimatedStyle(() => ({
    opacity: copy.value,
    transform: [{ translateY: (1 - copy.value) * 12 }],
  }));

  const hues: Record<string, string> = {
    brand: c.brand,
    accent: c.accent,
    violet: c.violet,
    sky: c.sky,
  };

  return (
    <View style={[styles.wrap, { backgroundColor: c.canvas }]} pointerEvents="none">
      {CONFETTI.map((piece, index) => (
        <Confetti
          key={index}
          piece={piece}
          progress={fall}
          color={hues[piece.hue] ?? c.brand}
        />
      ))}

      <Animated.View style={[styles.mark, { backgroundColor: c.brand }, markStyle]}>
        <Ionicons name="checkmark" size={54} color={c.onBrand} />
      </Animated.View>

      <Animated.View style={[styles.copy, copyStyle]}>
        <Text style={[Type.display, styles.center, { color: c.text }]}>{title}</Text>
        <Text style={[Type.body, styles.center, { color: c.textMuted }]}>{subtitle}</Text>
      </Animated.View>
    </View>
  );
}

function Confetti({
  piece,
  progress,
  color,
}: {
  piece: (typeof CONFETTI)[number];
  progress: SharedValue<number>;
  color: string;
}) {
  const animated = useAnimatedStyle(() => {
    const t = progress.value;

    return {
      // Fades only at the very end, so the pieces are legible for most of the fall.
      opacity: t === 0 ? 0 : Math.min(1, (1 - t) * 3),
      transform: [
        { translateX: piece.x * SCREEN },
        { translateY: -140 + t * 420 },
        { rotate: `${t * piece.spin}deg` },
      ],
    };
  });

  return <Animated.View style={[styles.confetti, { backgroundColor: color }, animated]} />;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    width: 108,
    height: 108,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { marginTop: Space.xl, gap: Space.sm, paddingHorizontal: Space.xxl },
  center: { textAlign: 'center' },
  confetti: { position: 'absolute', width: 10, height: 14, borderRadius: 2 },
});
