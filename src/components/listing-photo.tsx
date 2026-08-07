import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Radius, Type } from '@/constants/design';
import type { Listing } from '@/lib/listings';

/**
 * Stand-in for owner-uploaded photography.
 *
 * Deliberately *not* random stock imagery: a lake or a forest on a Dhaka flat
 * listing reads as a mistake and undermines trust in the listing itself. A
 * designed placeholder reads as "photo pending" and stays on-brand until owner
 * accounts ship and real photos replace it.
 */
const TINTS = [
  { bg: '#0F766E', fg: '#99F6E4' },
  { bg: '#1E3A5F', fg: '#93C5FD' },
  { bg: '#78350F', fg: '#FCD34D' },
  { bg: '#3F3F46', fg: '#D4D4D8' },
  { bg: '#4C1D95', fg: '#DDD6FE' },
] as const;

function tintFor(id: string) {
  const sum = [...id].reduce((total, char) => total + char.charCodeAt(0), 0);
  return TINTS[sum % TINTS.length];
}

export function ListingPhoto({
  listing,
  style,
  iconSize = 34,
  showArea = true,
}: {
  listing: Listing;
  style?: ViewStyle;
  iconSize?: number;
  showArea?: boolean;
}) {
  const tint = tintFor(listing.id);

  return (
    <View style={[styles.wrap, { backgroundColor: tint.bg }, style]}>
      {/* Offset discs suggest depth without needing a gradient module */}
      <View style={[styles.disc, styles.discOne, { backgroundColor: tint.fg, opacity: 0.12 }]} />
      <View style={[styles.disc, styles.discTwo, { backgroundColor: tint.fg, opacity: 0.09 }]} />

      <Ionicons name="business-outline" size={iconSize} color={tint.fg} />

      {showArea ? (
        <Text style={[Type.micro, { color: tint.fg, opacity: 0.85 }]} numberOfLines={1}>
          {listing.area.toUpperCase()}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' },
  disc: { position: 'absolute', borderRadius: Radius.pill },
  discOne: { width: 180, height: 180, top: -70, right: -60 },
  discTwo: { width: 120, height: 120, bottom: -50, left: -30 },
});
