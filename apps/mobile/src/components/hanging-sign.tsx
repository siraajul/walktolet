import { type ReactNode, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Font, Radius, useTheme } from '@/constants/design';
import { Spring, SWING, Timing } from '@/constants/motion';

/**
 * A To-Let board on two cords and a nail.
 *
 * This is the app's one recurring character: it introduces the product, marks
 * the empty states, and is what goes up when a flat is published. It drops in
 * and swings to rest, and a tap sets it going again — boards on gates get
 * knocked, and nobody can resist doing it here either.
 *
 * It only ever rotates about the nail, so the whole thing is one transform on
 * the UI thread. Under reduced motion it simply hangs still.
 */
export function HangingSign({
  children,
  width = 220,
  cord = 56,
  delay = 0,
  swing = 9,
  tone = 'board',
  colors,
  style,
}: {
  children: ReactNode;
  width?: number;
  /** Height of the cords above the board. */
  cord?: number;
  delay?: number;
  /** Degrees it starts from. Sign flips the side it swings in from. */
  swing?: number;
  tone?: 'board' | 'brand' | 'surface';
  /** For backgrounds that ignore the theme, where theme colours would clash. */
  colors?: { board: string; cord: string };
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const drop = useSharedValue(reduced ? 1 : 0);
  const angle = useSharedValue(reduced ? 0 : swing);

  useEffect(() => {
    if (reduced) return;
    drop.set(withDelay(delay, withSpring(1, Spring.settle)));
    angle.set(withDelay(delay, withSpring(0, SWING)));
  }, [reduced, delay, drop, angle]);

  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(1, drop.get() * 2),
    transform: [{ translateY: (1 - drop.get()) * -70 }, { rotate: `${angle.get()}deg` }],
  }));

  const nudge = () => {
    if (reduced) return;
    const push = angle.get() >= 0 ? -7 : 7;
    angle.set(withSequence(withTiming(push, Timing.instant), withSpring(0, SWING)));
  };

  const fill = colors?.board ?? (tone === 'board' ? c.board : tone === 'brand' ? c.brand : c.surface);
  const cordColor = colors?.cord ?? c.text;
  const inset = width * 0.16;

  return (
    <Animated.View style={[{ width, transformOrigin: 'top center' }, animated, style]}>
      {/* Decorative: the board's own text is what a screen reader should get. */}
      <Pressable onPress={nudge} accessible={false} focusable={false}>
        <Svg width={width} height={cord} style={{ marginBottom: -2 }}>
          <Path
            d={`M${width / 2} 7 L${inset} ${cord} M${width / 2} 7 L${width - inset} ${cord}`}
            stroke={cordColor}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Circle cx={width / 2} cy={7} r={5.5} fill={cordColor} />
        </Svg>
        <View style={[styles.board, { backgroundColor: fill }]}>{children}</View>
      </Pressable>
    </Animated.View>
  );
}

/** The wording on the board, in both of the languages a Dhaka gate uses. */
export function SignLettering({ size = 44, color }: { size?: number; color: string }) {
  // Whole numbers: Android measures a fractional size narrower than it draws
  // it, and wraps the last word out of sight.
  const latin = Math.round(size);
  const bangla = Math.round(size * 0.46);
  return (
    <View style={styles.lettering} accessible accessibilityLabel="To-Let">
      <Text style={{ fontFamily: Font.heavy, fontSize: latin, lineHeight: latin * 1.08, letterSpacing: -latin * 0.03, color }}>
        TO-LET
      </Text>
      <Text style={{ fontFamily: Font.bangla, fontSize: bangla, lineHeight: Math.round(size * 0.76), color }}>
        ভাড়া হবে
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    borderRadius: Radius.lg,
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lettering: { alignItems: 'center' },
});
