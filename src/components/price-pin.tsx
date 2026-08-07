import { StyleSheet, Text, View } from 'react-native';

import { Radius, Shadow, Type, type ThemeColors } from '@/constants/design';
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
  const background = selected ? colors.brand : colors.surface;
  const foreground = selected ? colors.onBrand : colors.brandStrong;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.pill,
          Shadow.card,
          {
            backgroundColor: background,
            borderColor: selected ? colors.brand : colors.brandStrong,
            transform: [{ scale: selected ? 1.08 : 1 }],
          },
        ]}>
        <Text style={[Type.label, { color: foreground }]} numberOfLines={1}>
          {formatRentShort(listing.rent)}
        </Text>
      </View>

      {/* Tail: points at the building, so the pill reads as anchored rather
          than floating near it. */}
      <View
        style={[
          styles.tail,
          {
            borderTopColor: selected ? colors.brand : colors.surface,
            transform: [{ scale: selected ? 1.08 : 1 }],
          },
        ]}
      />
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
