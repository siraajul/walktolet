import { StyleSheet, Text, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { ListingPhoto } from '@/components/listing-photo';
import { SaveButton } from '@/components/save-button';
import { Radius, Shadow, Space, Type, tenantColor, useTheme } from '@/constants/design';
import { useCommunity } from '@/lib/community';
import { type Listing, formatRentFull } from '@/lib/listings';
import { awayFrom, placeName } from '@/lib/places';
import { digits, msg, t } from '@/lib/i18n';

export const TENANT_LABEL: Record<Listing['tenantType'], string> = {
  family: msg('Family'),
  bachelor: msg('Bachelor'),
  any: msg('Family or bachelor'),
};

export const CARD_HEIGHT = 132;

/** Colour carries the category, so the eye sorts before it reads. */
export function TenantTag({ type }: { type: Listing['tenantType'] }) {
  const c = useTheme();
  const tenant = tenantColor(type, c);
  return (
    <View style={[styles.tag, { backgroundColor: tenant.bg }]}>
      <Text style={[Type.micro, { color: tenant.fg }]}>{t(TENANT_LABEL[type])}</Text>
    </View>
  );
}

/** "2 bed · 1 bath · 750 sqft", skipping a size the owner never gave. */
export function specLine(listing: Pick<Listing, 'beds' | 'baths' | 'sizeSqft'>): string {
  const parts = [
    t('{n} bed', { n: listing.beds }),
    t('{n} bath', { n: listing.baths }),
  ];
  if (listing.sizeSqft) parts.push(t('{n} sqft', { n: digits(listing.sizeSqft.toLocaleString('en-US')) }));
  return parts.join(' · ');
}

/**
 * The card in the map's bottom rail.
 *
 * Wide and short, because height is what covers the map. The photo sits at the
 * side so the rent, the area and the tenant type all fit on one line of sight.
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
  const { anchor } = useCommunity();

  return (
    <Bouncy
      onPress={onPress}
      accessibilityLabel={`${formatRentFull(listing.rent)}, ${listing.title}, ${placeName(listing.area)}`}
      style={[
        styles.card,
        Shadow.card,
        { width, backgroundColor: c.surface, borderColor: selected ? c.brand : c.surface },
      ]}>
      <ListingPhoto listing={listing} style={styles.photo} />
      <View style={styles.body}>
        <Text style={[Type.price, { color: c.text }]}>{formatRentFull(listing.rent)}</Text>
        <Text style={[Type.label, { color: c.text }]} numberOfLines={1}>
          {placeName(listing.area)}
        </Text>
        <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
          {specLine(listing)}
        </Text>
        <View style={{ flex: 1 }} />
        <View style={styles.foot}>
          <TenantTag type={listing.tenantType} />
          {anchor ? (
            <Text style={[Type.caption, { color: c.textMuted, flexShrink: 1 }]} numberOfLines={1}>
              {awayFrom(listing, anchor)}
            </Text>
          ) : null}
        </View>
      </View>
      <SaveButton listingId={listing.id} size={20} variant="plain" style={styles.save} />
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  card: {
    height: CARD_HEIGHT,
    flexDirection: 'row',
    borderRadius: Radius.lg,
    borderWidth: 2.5,
  },
  photo: {
    width: 112,
    borderTopLeftRadius: Radius.lg - 3,
    borderBottomLeftRadius: Radius.lg - 3,
  },
  body: { flex: 1, padding: Space.md, paddingRight: Space.sm, gap: 1 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  save: { position: 'absolute', top: 3, right: 3 },
  tag: {
    alignSelf: 'flex-start',
    paddingHorizontal: Space.sm,
    paddingVertical: 3,
    borderRadius: 6,
  },
});
