import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ListingPhoto } from '@/components/listing-photo';
import { SaveButton } from '@/components/save-button';
import { Radius, Shadow, Space, Type, useTheme } from '@/constants/design';
import { type Listing, formatRentFull } from '@/lib/listings';

/**
 * The card shown in the map's bottom rail. Kept deliberately compact: it floats
 * over the map, so it must not swallow the very thing it is annotating.
 */
export function ListingCard({
  listing,
  selected,
  width,
  onPress,
}: {
  listing: Listing;
  selected: boolean;
  width: number;
  onPress: () => void;
}) {
  const c = useTheme();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        Shadow.card,
        {
          width,
          backgroundColor: c.surface,
          borderColor: selected ? c.brand : 'transparent',
          opacity: pressed ? 0.9 : 1,
        },
      ]}>
      <View style={styles.imageWrap}>
        <ListingPhoto listing={listing} style={styles.image} />
        <View style={[styles.badge, { backgroundColor: c.surface }]}>
          <Text style={[Type.micro, { color: c.text }]}>
            {listing.tenantType === 'any' ? 'ANY' : listing.tenantType.toUpperCase()}
          </Text>
        </View>
        <SaveButton listingId={listing.id} size={17} style={styles.save} />
      </View>

      <View style={styles.body}>
        <Text style={[Type.price, { color: c.text }]}>{formatRentFull(listing.rent)}</Text>
        <Text style={[Type.label, { color: c.text }]} numberOfLines={1}>
          {listing.title}
        </Text>

        <View style={styles.metaRow}>
          <Meta icon="location-outline" text={listing.area} color={c.textMuted} />
          <Meta icon="bed-outline" text={`${listing.beds}`} color={c.textMuted} />
          <Meta icon="resize-outline" text={`${listing.sizeSqft} sqft`} color={c.textMuted} />
        </View>
      </View>
    </Pressable>
  );
}

function Meta({
  icon,
  text,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  color: string;
}) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={13} color={color} />
      <Text style={[Type.caption, { color }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 2,
    overflow: 'hidden',
  },
  imageWrap: { height: 104 },
  image: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: Space.sm,
    left: Space.sm,
    paddingHorizontal: Space.sm,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  save: { position: 'absolute', top: Space.sm, right: Space.sm },
  body: { padding: Space.md, gap: 3 },
  metaRow: { flexDirection: 'row', gap: Space.md, marginTop: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
});
