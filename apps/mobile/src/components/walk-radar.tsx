import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Radius, Type, useTheme } from '@/constants/design';
import { Spring } from '@/constants/motion';
import { t } from '@/lib/i18n';

const WALKER = require('@/assets/art/walker.webp');

const SIZE = 280;
const RINGS = [0, 1 / 3, 2 / 3];
const BOARDS = [
  { x: 34, y: 52, minutes: 4, delay: 350 },
  { x: 196, y: 38, minutes: 7, delay: 550 },
  { x: 208, y: 182, minutes: 9, delay: 750 },
  { x: 18, y: 196, minutes: 12, delay: 950 },
];

/** You in the middle, flats turning up around you at walking distance. */
export function WalkRadar() {
  const c = useTheme();
  const reduced = useReducedMotion();
  const phase = useSharedValue(reduced ? 0.6 : 0);

  useEffect(() => {
    if (reduced) return;
    phase.set(withRepeat(withTiming(1, { duration: 4200, easing: Easing.linear }), -1));
  }, [reduced, phase]);

  return (
    <View style={styles.wrap} accessible={false} importantForAccessibility="no-hide-descendants">
      {RINGS.map((offset) => (
        <Ring key={offset} offset={offset} phase={phase} color={c.brand} />
      ))}
      <View style={[styles.you, { borderColor: c.board }]}>
        <Image source={WALKER} style={styles.walker} />
      </View>
      {BOARDS.map((board) => (
        <Pop key={board.minutes} x={board.x} y={board.y} delay={board.delay}>
          <View style={[styles.board, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[Type.label, { color: c.text }]}>{t('{n} min', { n: board.minutes })}</Text>
          </View>
        </Pop>
      ))}
    </View>
  );
}

function Ring({ offset, phase, color }: { offset: number; phase: SharedValue<number>; color: string }) {
  const animated = useAnimatedStyle(() => {
    const spread = (phase.get() + offset) % 1;
    return { opacity: (1 - spread) * 0.55, transform: [{ scale: 0.25 + spread * 0.75 }] };
  });
  return <Animated.View style={[styles.ring, { backgroundColor: color }, animated]} />;
}

function Pop({ x, y, delay, children }: { x: number; y: number; delay: number; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const shown = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (!reduced) shown.set(withDelay(delay, withSpring(1, Spring.enter)));
  }, [reduced, delay, shown]);

  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.get()),
    transform: [{ translateY: (1 - shown.get()) * 14 }, { scale: 0.92 + shown.get() * 0.08 }],
  }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y }, animated]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  ring: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: Radius.pill },
  you: { width: 108, height: 108, borderRadius: Radius.pill, borderWidth: 3, overflow: 'hidden' },
  walker: { flex: 1 },
  board: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: Radius.sm, borderWidth: 1 },
});
