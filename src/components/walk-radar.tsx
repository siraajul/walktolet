import { Ionicons } from '@expo/vector-icons';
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

const SIZE = 280;
const RINGS = [0, 1 / 3, 2 / 3];
const BOARDS = [
  { x: 34, y: 52, label: '4 min', delay: 350 },
  { x: 196, y: 38, label: '7 min', delay: 550 },
  { x: 208, y: 182, label: '9 min', delay: 750 },
  { x: 18, y: 196, label: '12 min', delay: 950 },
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
      <View style={[styles.you, { backgroundColor: c.board }]}>
        <Ionicons name="walk" size={36} color={c.onBoard} />
      </View>
      {BOARDS.map((board) => (
        <Pop key={board.label} x={board.x} y={board.y} delay={board.delay}>
          <View style={[styles.board, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[Type.label, { color: c.text }]}>{board.label}</Text>
          </View>
        </Pop>
      ))}
    </View>
  );
}

function Ring({ offset, phase, color }: { offset: number; phase: SharedValue<number>; color: string }) {
  const animated = useAnimatedStyle(() => {
    const t = (phase.get() + offset) % 1;
    return { opacity: (1 - t) * 0.55, transform: [{ scale: 0.25 + t * 0.75 }] };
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
  you: { width: 76, height: 76, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  board: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: Radius.sm, borderWidth: 1 },
});
