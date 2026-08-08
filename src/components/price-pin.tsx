import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Radius, Shadow, Type, tenantColor, type ThemeColors } from '@/constants/design';
import { Spring, Timing } from '@/constants/motion';
import { formatRentShort, type Listing } from '@/lib/listings';

/**
 * The map marker.
 *
 * Circles with a number inside read as "data points"; a shaped pill with a
 * tail reads as a place — which is why every mature property map (Airbnb,
 * Zillow, Rightmove) uses this form. It is a real React Native view rather
 * than a MapLibre symbol layer because `Images` exposes no stretchable
 * regions, so `icon-text-fit` would distort the pill's rounded corners as the
 * price text changes width.
 *
 * Selection is a spring rather than a jump. The pin is what connects the card
 * you are swiping to the building on the street, and that link only reads if
 * the eye can follow it — an instant swap between two pins gives it nothing to
 * track. The colour crossfades on a tween underneath, because a bouncing
 * colour looks like a rendering fault.
 */
export function PricePin({
  listing,
  selected,
  colors,
}: {
  listing: Listing;
  selected: boolean;
  colors: ThemeColors;
}) {
  const progress = useSharedValue(selected ? 1 : 0);
  const lift = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(selected ? 1 : 0, Timing.quick);
    lift.value = withSpring(selected ? 1 : 0, selected ? Spring.pop : Spring.settle);
  }, [selected, progress, lift]);

  // Unselected pins take the tenant hue, so a glance at the map sorts family
  // from bachelor before a single price is read.
  const tenant = tenantColor(listing.tenantType, colors);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + lift.value * 0.14 }],
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.surface, colors.brand]),
    borderColor: interpolateColor(progress.value, [0, 1], [tenant.fg, colors.brand]),
  }));

  const tailStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + lift.value * 0.14 }],
    borderTopColor: interpolateColor(progress.value, [0, 1], [colors.surface, colors.brand]),
  }));

  const textColor = useDerivedValue(() =>
    interpolateColor(progress.value, [0, 1], [tenant.fg, colors.onBrand])
  );

  const labelStyle = useAnimatedStyle(() => ({ color: textColor.value }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.pill, Shadow.card, pillStyle]}>
        <Animated.Text style={[Type.label, labelStyle]} numberOfLines={1}>
          {formatRentShort(listing.rent)}
        </Animated.Text>
      </Animated.View>

      {/* Tail: points at the building, so the pill reads as anchored rather
          than floating near it. */}
      <Animated.View style={[styles.tail, tailStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    minWidth: 56,
    alignItems: 'center',
  },
  tail: {
    width: 0,
    height: 0,
    marginTop: -1,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
