import { StyleSheet, Text, View } from 'react-native';

import { RentBar } from '@/components/rent-bar';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { fairness } from '@/lib/fairness';
import { plural, t, taka } from '@/lib/i18n';
import type { Listing } from '@/lib/listings';
import { placeName } from '@/lib/places';

/** Is this rent fair? Nothing at all when there is too little to compare with. */
export function FairRent({ listing, listings }: { listing: Listing; listings: Listing[] }) {
  const c = useTheme();
  const fair = fairness(listing, listings);
  if (!fair) return null;

  const { verdict, gap, range, area } = fair;
  const headline =
    verdict === 'usual'
      ? t('About the usual rent')
      : verdict === 'below'
        ? t('{gap} below similar flats', { gap: taka(gap) })
        : t('{gap} above similar flats', { gap: taka(gap) });
  // Judged only against its own area. Across the city it is a fact, not a verdict.
  const color = !area || verdict === 'usual' ? c.text : verdict === 'below' ? c.good : c.danger;
  const flats = plural(listing.beds, '{n} bed', '{n} beds');
  const low = Math.min(range.low.rent, listing.rent);
  const high = Math.max(range.high.rent, listing.rent);

  return (
    <View style={[styles.card, { backgroundColor: c.surface }]}>
      <View style={{ gap: 2 }}>
        <Text style={[Type.title, { color }]}>{headline}</Text>
        <Text style={[Type.caption, { color: c.textMuted }]}>
          {area
            ? t('Against {n} other flats with {beds} in {area}. They usually ask {rent}.', {
                n: range.count,
                beds: flats,
                area: placeName(area),
                rent: taka(range.typical),
              })
            : t('Against {n} other flats with {beds} across Dhaka, where areas differ a lot. They usually ask {rent}.', {
                n: range.count,
                beds: flats,
                rent: taka(range.typical),
              })}
        </Text>
      </View>
      <View style={styles.bar}>
        <RentBar low={range.low.rent} high={range.high.rent} from={low} to={high} typical={listing.rent} />
      </View>
      <View style={styles.ends}>
        <Text style={[Type.caption, { color: c.textMuted }]}>{taka(low)}</Text>
        <Text style={[Type.micro, { color: c.text }]}>{t('This flat: {rent}', { rent: taka(listing.rent) })}</Text>
        <Text style={[Type.caption, { color: c.textMuted }]}>{taka(high)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: Space.xl, gap: Space.md, borderRadius: Radius.lg },
  // Room for the knob to hang past either end of the bar.
  bar: { paddingVertical: Space.sm, paddingHorizontal: Space.sm },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
