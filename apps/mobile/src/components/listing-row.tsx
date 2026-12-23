import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { specLine } from '@/components/listing-card';
import { ListingPhoto } from '@/components/listing-photo';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { type Listing, formatRentFull } from '@/lib/listings';
import { placeName } from '@/lib/places';

/** One flat in a list — nearby, saved, or an owner's own. */
export function ListingRow({
  listing,
  onPress,
  note,
  trailing,
}: {
  listing: Listing;
  onPress: () => void;
  /** Third line: walking time, freshness — whatever this list is about. */
  note?: ReactNode;
  trailing?: ReactNode;
}) {
  const c = useTheme();
  return (
    <View style={styles.row}>
      <Bouncy
        onPress={onPress}
        scaleTo={0.985}
        accessibilityLabel={`${formatRentFull(listing.rent)}, ${listing.title}, ${placeName(listing.area)}`}
        style={styles.main}>
        <ListingPhoto listing={listing} style={styles.photo} />
        <View style={styles.text}>
          <Text style={[Type.price, { color: c.text }]}>{formatRentFull(listing.rent)}</Text>
          <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
            {placeName(listing.area)} · {specLine(listing)}
          </Text>
          {note}
        </View>
      </Bouncy>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Space.md },
  photo: { width: 84, height: 84, borderRadius: Radius.md },
  text: { flex: 1, gap: 3 },
});
