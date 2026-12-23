import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { HangingSign, SignLettering } from '@/components/hanging-sign';
import { Space, Type, useTheme } from '@/constants/design';

/**
 * The moment a listing goes live: your sign goes up.
 *
 * Publishing is the hardest thing this app asks of anyone, so it gets the
 * board from the first screen, now hung for real, with confetti behind it.
 */
const CONFETTI = Array.from({ length: 22 }, (_, index) => ({
  // Fixed rather than random, so a re-render cannot reshuffle it mid-fall.
  x: ((index * 0.618) % 1) - 0.5,
  delay: (index % 6) * 0.06,
  spin: (index % 2 ? 1 : -1) * (180 + (index % 5) * 70),
  hue: index % 4,
  tall: index % 3 === 0,
}));

export function Celebration({
  title,
  subtitle,
  onDone,
}: {
  title: string;
  subtitle: string;
  /** Fired once the board has landed, so the next step can appear under it. */
  onDone?: () => void;
}) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const fall = useSharedValue(0);

  useEffect(() => {
    if (!reduced) fall.set(withDelay(250, withTiming(1, { duration: 2200, easing: Easing.linear })));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    const timer = setTimeout(() => onDone?.(), reduced ? 0 : 900);
    return () => clearTimeout(timer);
    // Plays once. A new onDone identity from the parent must not replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hues = [c.brand, c.family, c.danger, c.bachelor];

  return (
    <View style={styles.wrap}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {CONFETTI.map((piece, index) => (
          <Confetti key={index} piece={piece} progress={fall} color={hues[piece.hue]} />
        ))}
      </View>
      <HangingSign width={236} cord={84} swing={14}>
        <SignLettering size={48} color={c.onBoard} />
      </HangingSign>
      <View style={styles.copy}>
        <Text style={[Type.display, styles.center, { color: c.text }]}>{title}</Text>
        <Text style={[Type.body, styles.center, { color: c.textMuted }]}>{subtitle}</Text>
      </View>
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
  const { width, height } = useWindowDimensions();
  const animated = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (progress.get() - piece.delay) / (1 - piece.delay)));
    return {
      opacity: t === 0 ? 0 : Math.min(1, (1 - t) * 4),
      transform: [
        { translateX: width / 2 + piece.x * width + Math.sin(t * 7 + piece.x * 9) * 16 },
        // Gravity: slow off the top, faster as it goes.
        { translateY: -30 + (0.35 * t + 0.65 * t * t) * height * 0.95 },
        { rotate: `${t * piece.spin}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[styles.confetti, { backgroundColor: color, height: piece.tall ? 16 : 9 }, animated]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', paddingTop: '18%' },
  copy: { marginTop: Space.xxl, gap: Space.sm, paddingHorizontal: Space.xxl },
  center: { textAlign: 'center' },
  confetti: { position: 'absolute', top: 0, left: 0, width: 9, borderRadius: 2 },
});
