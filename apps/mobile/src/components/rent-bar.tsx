import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Radius, useTheme } from '@/constants/design';
import { Timing } from '@/constants/motion';

/**
 * Lowest to highest rent, drawn on a scale shared with its neighbours so the
 * bars can be compared by eye. The knob marks the typical rent.
 *
 * Decorative: whoever uses it writes the same numbers in words beside it.
 */
export function RentBar({
  low,
  high,
  from = 0,
  to,
  typical,
  strong,
  size = 10,
  delay = 0,
}: {
  low: number;
  high: number;
  /** The ends of the scale, not of this bar. */
  from?: number;
  to: number;
  typical?: number;
  /** The one to look at first. */
  strong?: boolean;
  size?: number;
  delay?: number;
}) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const grown = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (!reduced) grown.set(withDelay(delay, withTiming(1, Timing.slow)));
  }, [delay, grown, reduced]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: grown.get() }] }));
  const arrive = useAnimatedStyle(() => ({ opacity: grown.get() }));

  const span = Math.max(1, to - from);
  const at = (rent: number) => ((rent - from) / span) * 100;

  return (
    <View
      style={[styles.track, { height: size, backgroundColor: c.border }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {/* Inset by one dot, so a single flat at the very top still fits. */}
      <View style={[styles.scale, { marginRight: size }]}>
        <Animated.View
          style={[
            styles.bar,
            {
              left: `${at(low)}%`,
              right: `${100 - at(high)}%`,
              marginRight: -size,
              backgroundColor: strong ? c.board : c.brand,
            },
            grow,
          ]}
        />
      </View>
      {typical === undefined ? null : (
        <Animated.View
          style={[
            styles.knob,
            { left: `${at(typical)}%`, top: size / 2 - KNOB / 2 },
            { backgroundColor: c.surface, borderColor: c.brandStrong },
            arrive,
          ]}
        />
      )}
    </View>
  );
}

const KNOB = 26;

const styles = StyleSheet.create({
  track: { borderRadius: Radius.pill },
  scale: { flex: 1 },
  bar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: Radius.pill,
    transformOrigin: 'left',
  },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    marginLeft: -KNOB / 2,
    borderRadius: Radius.pill,
    borderWidth: 3,
  },
});
