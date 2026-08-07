import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Bouncy } from '@/components/bouncy';
import { ListingPhoto } from '@/components/listing-photo';
import { SaveButton } from '@/components/save-button';
import { Radius, Shadow, Space, Type, tenantColor, useTheme } from '@/constants/design';
import { staggerDelay } from '@/constants/motion';
import { type Listing, formatRentFull } from '@/lib/listings';

const TENANT_LABEL: Record<Listing['tenantType'], string> = {
  family: 'FAMILY',
  bachelor: 'BACHELOR',
  any: 'EITHER',
};

/**
 * The card shown in the map's bottom rail. Kept deliberately compact: it floats
 * over the map, so it must not swallow the very thing it is annotating.
 *
 * Cards arrive as a wave rather than a wall — the stagger is what turns "the
 * list appeared" into "the list arrived", and it costs nothing because the
 * whole thing runs on the UI thread.
 */
export function ListingCard({
  listing,
  selected,
  width,
  index = 0,
  onPress,
}: {
  listing: Listing;
  selected: boolean;
  width: number;
  /** Position in the rail, for the entrance stagger. */
  index?: number;
  onPress: () => void;
}) {
  const c = useTheme();
  const tenant = tenantColor(listing.tenantType, c);

  return (
    <Animated.View entering={FadeInDown.delay(staggerDelay(index)).springify().damping(16)}>
      <Bouncy
        onPress={onPress}
        scaleTo={0.97}
        style={[
          styles.card,
          Shadow.card,
          {
            width,
            backgroundColor: c.surface,
            borderColor: selected ? c.brand : 'transparent',
          },
        ]}>
        <View style={styles.imageWrap}>
          <ListingPhoto listing={listing} style={styles.image} />

          {/* Colour carries the category, so the eye sorts before it reads. */}
          <View style={[styles.badge, { backgroundColor: tenant.bg }]}>
            <Text style={[Type.micro, { color: tenant.fg }]}>
              {TENANT_LABEL[listing.tenantType]}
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
      </Bouncy>
    </Animated.View>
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
