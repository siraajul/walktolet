import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { ListingRow } from '@/components/listing-row';
import { RentBar } from '@/components/rent-bar';
import { Button, Notice } from '@/components/ui/kit';
import { Space, Type, useTheme } from '@/constants/design';
import { staggerDelay } from '@/constants/motion';
import { countActiveFilters, formatBudget, NO_FILTERS } from '@/lib/filters';
import type { Listing } from '@/lib/listings';
import {
  comparableFlats,
  ENOUGH_FOR_TYPICAL,
  flatsIn,
  neighbourhoodOf,
  type RentRange,
  rentRange,
  rentsByNeighbourhood,
  rentsBySize,
} from '@/lib/rents';
import { useCommunity } from '@/lib/community';
import { placeName } from '@/lib/places';
import { useStore } from '@/lib/store';
import { msg, plural, t, taka } from '@/lib/i18n';

const BLURB = {
  all: msg('Monthly rent asked for {flats} listed now.'),
  filtered: msg('Monthly rent asked for {flats} that fit your filters.'),
};

const flats = (count: number) => plural(count, '{n} flat', '{n} flats');

const spread = ({ low, high }: RentRange) =>
  low.rent === high.rent
    ? formatBudget(low.rent)
    : t('{low} to {high}', { low: formatBudget(low.rent), high: formatBudget(high.rent) });

/**
 * What an area costs: lowest, highest and typical rent, then the same by
 * bedrooms and against the other areas. Opened from the map, about whichever
 * place the search bar names.
 */
export default function RentsScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scroll = useRef<ScrollView>(null);
  const params = useLocalSearchParams<{ label?: string; lat?: string; lng?: string }>();
  const { availableListings, filters, ready, usingSamples, setFocus } = useStore();
  const { anchor } = useCommunity();

  const here = params.label
    ? neighbourhoodOf({ label: params.label, lat: Number(params.lat), lng: Number(params.lng) })
    : null;
  const hereLabel = here?.label;

  const pool = useMemo(() => comparableFlats(availableListings, filters, anchor), [availableListings, filters, anchor]);
  const local = here ? flatsIn(pool, here) : pool;
  const range = rentRange(local);
  const sizes = rentsBySize(local);
  const areas = useMemo(() => rentsByNeighbourhood(pool), [pool]);
  const dearest = Math.max(...pool.map((listing) => listing.rent));

  // The budget is left out of the sums, so it does not count as a filter here.
  const filtered = countActiveFilters({ ...filters, maxRent: NO_FILTERS.maxRent }) > 0;

  // Replaces the sheet: a screen pushed from a sheet would open underneath it.
  const open = (listing: Listing) => router.replace(`/listing/${listing.id}`);

  return (
    // Not collapsable, for the same reason as the filter sheet.
    <View collapsable={false} style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Space.xxl }]}
        showsVerticalScrollIndicator={false}>
        <View style={{ gap: Space.xs }}>
          <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
            {t('Rents in {place}', { place: placeName(hereLabel ?? 'Dhaka') })}
          </Text>
          <Text style={[Type.body, { color: c.textMuted }]}>
            {range
              ? t(filtered ? BLURB.filtered : BLURB.all, { flats: flats(range.count) }) +
                (filters.maxRent === null ? '' : ` ${t('Your budget isn’t counted.')}`)
              : !ready
                ? t('Loading')
                : filtered
                  ? t('Nothing here fits your filters.')
                  : t('Nothing is listed here yet.')}
          </Text>
        </View>

        {usingSamples ? (
          <Notice icon="cloud-offline">{t('You’re offline. These are sample flats, not real rents.')}</Notice>
        ) : null}

        {range && range.count > 1 ? (
          <View style={{ gap: Space.lg }}>
            <View style={styles.ends}>
              <View>
                <Text style={[Type.label, { color: c.textMuted }]}>{t('Lowest')}</Text>
                <Text style={[Type.display, { color: c.text }]}>{formatBudget(range.low.rent)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[Type.label, { color: c.textMuted }]}>{t('Highest')}</Text>
                <Text style={[Type.display, { color: c.text }]}>{formatBudget(range.high.rent)}</Text>
              </View>
            </View>
            <RentBar
              low={range.low.rent}
              high={range.high.rent}
              from={range.low.rent}
              to={range.high.rent}
              typical={range.count >= ENOUGH_FOR_TYPICAL ? range.typical : undefined}
              size={14}
            />
            <Text style={[Type.body, { color: c.text }]}>
              {range.count >= ENOUGH_FOR_TYPICAL
                ? t('Half ask {rent} or less.', { rent: taka(range.typical) })
                : t('Only {flats} to go on, so treat this as a rough guide.', { flats: flats(range.count) })}
            </Text>
          </View>
        ) : null}

        {range ? (
          <View style={{ gap: Space.md }}>
            <Tagged tag={range.count > 1 ? t('Lowest rent') : t('The only flat here')} listing={range.low} onPress={open} />
            {range.count > 1 ? <Tagged tag={t('Highest rent')} listing={range.high} onPress={open} /> : null}
          </View>
        ) : null}

        {range && sizes.length > 1 ? (
          <View>
            <Text style={[Type.title, styles.heading, { color: c.text }]}>{t('By bedrooms')}</Text>
            {sizes.map(({ key: beds, range: size }, index) => (
              <Row
                key={beds}
                name={beds ? t('{n} bed', { n: beds }) : t('Studio')}
                range={size}
                to={range.high.rent}
                delay={staggerDelay(index)}
              />
            ))}
          </View>
        ) : null}

        {areas.length > 1 ? (
          <View>
            <Text style={[Type.title, styles.heading, { color: c.text }]}>
              {here ? t('Compared with other areas') : t('By area')}
            </Text>
            <Text style={[Type.caption, { color: c.textMuted }]}>
              {t('Cheapest first. Tap one to see it on the map.')}
            </Text>
            {areas.map(({ key: place, range: area }, index) => (
              <Bouncy
                key={place.label}
                scaleTo={0.985}
                accessibilityState={{ selected: place.label === hereLabel }}
                accessibilityLabel={`${placeName(place.label)}, ${flats(area.count)}, ${spread(area)}`}
                onPress={() => {
                  setFocus(place);
                  router.back();
                }}>
                <Row
                  name={placeName(place.label)}
                  detail={flats(area.count)}
                  range={area}
                  to={dearest}
                  strong={place.label === hereLabel}
                  delay={staggerDelay(index)}
                />
              </Bouncy>
            ))}
            {here ? (
              <Button
                label={t('See all of Dhaka')}
                variant="quiet"
                style={styles.all}
                onPress={() => {
                  router.setParams({ label: '', lat: '', lng: '' });
                  scroll.current?.scrollTo({ y: 0, animated: true });
                }}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Tagged({
  tag,
  listing,
  onPress,
}: {
  tag: string;
  listing: Listing;
  onPress: (listing: Listing) => void;
}) {
  const c = useTheme();
  return (
    <ListingRow
      listing={listing}
      onPress={() => onPress(listing)}
      note={<Text style={[Type.micro, { color: c.text }]}>{tag}</Text>}
    />
  );
}

function Row({
  name,
  detail,
  range,
  to,
  strong,
  delay,
}: {
  name: string;
  detail?: string;
  range: RentRange;
  to: number;
  strong?: boolean;
  delay: number;
}) {
  const c = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={[Type.label, { color: c.text, flexShrink: 1 }]} numberOfLines={1}>
          {name}
        </Text>
        {detail ? <Text style={[Type.caption, { color: c.textMuted }]}>{detail}</Text> : null}
        <Text style={[Type.label, styles.rowRange, { color: c.text }]}>{spread(range)}</Text>
      </View>
      <RentBar low={range.low.rent} high={range.high.rent} to={to} strong={strong} delay={delay} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Space.xl, paddingTop: Space.xxl, gap: 28 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: Space.md, flexWrap: 'wrap' },
  heading: { marginBottom: Space.xs },
  all: { marginTop: Space.lg },
  row: { gap: Space.sm, paddingVertical: Space.md },
  rowText: { flexDirection: 'row', alignItems: 'baseline', gap: Space.sm },
  rowRange: { marginLeft: 'auto' },
});
