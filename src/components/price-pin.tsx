import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Shadow, Type, type ThemeColors } from '@/constants/design';
import { Spring, SWING, Timing } from '@/constants/motion';
import type { PinPhase } from '@/hooks/use-pin-drop';
import { formatRentShort, type Listing } from '@/lib/listings';

const DROP_HEIGHT = 64;

/**
 * The map marker: a small To-Let board standing on its building.
 *
 * Every board is paint-black; the selected one turns sign-yellow, grows, and
 * rocks on its point. That movement is what ties the card being swiped to a
 * building on the street — a silent colour swap between two pins gives the eye
 * nothing to follow.
 */
export function PricePin({
  listing,
  selected,
  colors,
  phase = 'rest',
  delay = 0,
}: {
  listing: Listing;
  selected: boolean;
  colors: ThemeColors;
  /** Where the map's pins are in a drop. Only the main map drops them. */
  phase?: PinPhase;
  /** Holds this pin back a little, so a street fills rather than lands at once. */
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(selected ? 1 : 0);
  const lift = useSharedValue(selected ? 1 : 0);
  const rock = useSharedValue(0);
  /** 1 is up in the air, 0 is standing. The spring passes 0, which is the thud. */
  const fall = useSharedValue(phase === 'rest' ? 0 : 1);

  useEffect(() => {
    if (phase === 'raised') fall.set(1);
    if (phase === 'falling') fall.set(withDelay(delay, withSpring(0, Spring.enter)));
  }, [phase, delay, fall]);

  useEffect(() => {
    progress.set(withTiming(selected ? 1 : 0, Timing.quick));
    lift.set(withSpring(selected ? 1 : 0, Spring.settle));
    if (selected && !reduced) {
      rock.set(withSequence(withTiming(-8, Timing.instant), withSpring(0, SWING)));
    }
  }, [selected, reduced, progress, lift, rock]);

  const board = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [colors.board, colors.brand]),
  }));
  const tail = useAnimatedStyle(() => ({
    borderTopColor: interpolateColor(progress.get(), [0, 1], [colors.board, colors.brand]),
  }));
  const label = useAnimatedStyle(() => ({
    color: interpolateColor(progress.get(), [0, 1], [colors.onBoard, colors.onBrand]),
  }));
  const wrap = useAnimatedStyle(() => ({
    opacity: Math.min(1, (1 - fall.get()) * 3),
    transform: [
      // The overshoot squashes the board onto its point instead of pushing it
      // through the street.
      { translateY: Math.max(0, fall.get()) * -DROP_HEIGHT },
      { scale: 1 + lift.get() * 0.2 },
      { rotate: `${rock.get()}deg` },
      { scaleY: 1 + Math.min(0, fall.get()) * 2.5 },
    ],
  }));

  return (
    // Padding gives the scaled, rocking board room: Android clips a marker to
    // the bounds it was measured at.
    <View style={styles.room} collapsable={false}>
      <Animated.View style={[styles.wrap, wrap]}>
        <Animated.View style={[styles.board, Shadow.card, board]}>
          <Animated.Text style={[Type.label, label]} numberOfLines={1}>
            {formatRentShort(listing.rent)}
          </Animated.Text>
        </Animated.View>
        <Animated.View style={[styles.tail, tail]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { paddingHorizontal: 12, paddingTop: 14 },
  wrap: { alignItems: 'center', transformOrigin: 'bottom center' },
  board: {
    minWidth: 50,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignItems: 'center',
  },
  tail: {
    width: 0,
    height: 0,
    marginTop: -1,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
