import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, Text, View, type ImageStyle, type ViewStyle } from 'react-native';

import { Radius, Type } from '@/constants/design';
import type { Listing } from '@/lib/listings';
import { useStore } from '@/lib/store';
import { photoUrl } from '@/lib/supabase';

/**
 * An owner's photo, or a designed placeholder when there is none.
 *
 * The placeholder is deliberately *not* random stock imagery: a lake or a
 * forest on a Dhaka flat listing reads as a mistake and undermines trust in
 * the listing itself. A tinted mark reads as "photo pending" instead.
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
  /** Lists want the small object; a full-bleed hero wants the large one. */
  size = 'thumb',
}: {
  listing: Listing;
  style?: ViewStyle;
  iconSize?: number;
  showArea?: boolean;
  size?: 'thumb' | 'full';
}) {
  const { photoFor } = useStore();
  const photo = photoFor(listing.id);
  const tint = tintFor(listing.id);

  if (photo) {
    return (
      <Image
        source={{ uri: photoUrl(size === 'full' ? photo.full : photo.thumb) }}
        // Callers only ever pass layout (size, radius); the two style types
        // disagree on `overflow` alone, which none of them set.
        style={[styles.wrap as ImageStyle, style as ImageStyle]}
        contentFit="cover"
        transition={180}
      />
    );
  }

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
