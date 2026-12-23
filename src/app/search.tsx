import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { Font, Radius, Space, Type, useTheme } from '@/constants/design';
import { AREAS } from '@/lib/areas';
import { distanceMeters, formatRentFull } from '@/lib/listings';
import { placeName } from '@/lib/places';
import { useStore } from '@/lib/store';
import { getLanguage, plural, t } from '@/lib/i18n';

/**
 * Area search, presented as a native form sheet so the map stays full-bleed
 * behind it. A header search bar would push the map down, and on a map-first
 * screen the map is the content — not a list the header sits above.
 *
 * Dhaka has no reliable street-level geocoder, so this searches the areas that
 * actually have listings rather than pretending to resolve arbitrary addresses.
 */
export default function SearchScreen() {
  const c = useTheme();
  const router = useRouter();
  const { availableListings, setFocus } = useStore();
  const [query, setQuery] = useState('');

  /** One entry per area, with a count and the cheapest rent in it. */
  const areas = useMemo(() => {
    const grouped = new Map<string, { count: number; from: number; lat: number; lng: number }>();

    for (const listing of availableListings) {
      const current = grouped.get(listing.area);
      if (current) {
        current.count += 1;
        current.from = Math.min(current.from, listing.rent);
      } else {
        grouped.set(listing.area, {
          count: 1,
          from: listing.rent,
          lat: listing.lat,
          lng: listing.lng,
        });
      }
    }

    const q = query.trim().toLowerCase();
    return [...grouped.entries()]
      .filter(([area]) => !q || area.toLowerCase().includes(q) || placeName(area).includes(q))
      .sort((a, b) => b[1].count - a[1].count);
  }, [availableListings, query]);

  /** Neighbourhoods with nothing listed still deserve to be findable. */
  const elsewhere = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AREAS.filter(
      (area) => !q || area.name.toLowerCase().includes(q) || area.bangla.includes(query.trim())
    ).map((area) => ({
      ...area,
      count: availableListings.filter(
        (listing) => distanceMeters(area.lat, area.lng, listing.lat, listing.lng) <= 1500
      ).length,
    }));
  }, [availableListings, query]);

  const choose = (area: string, lat: number, lng: number) => {
    setFocus({ label: area, lat, lng });
    router.back();
  };

  return (
    // Not collapsable, for the same reason as the filter sheet.
    <View collapsable={false} style={[styles.container, { backgroundColor: c.canvas }]}>
      <FlatList
        showsVerticalScrollIndicator={false}
        data={areas}
        keyExtractor={([area]) => area}
        keyboardShouldPersistTaps="handled"
        // Padding lives here because the iOS sheet repositions the list itself.
        contentContainerStyle={{ paddingHorizontal: Space.xl, paddingBottom: Space.xxl }}
        /* The field lives in the list header so the two share one layout pass.
           As siblings, the sheet's constrained height let the list draw over
           the field on iOS. Sticky keeps it pinned while results scroll. */
        stickyHeaderIndices={[0]}
        ListHeaderComponent={
          <View style={[styles.header, { backgroundColor: c.canvas }]}>
            <View style={[styles.field, { backgroundColor: c.surface, borderColor: c.brandStrong }]}>
              <Ionicons name="search" size={20} color={c.text} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('Dhanmondi, Mirpur 10…')}
                placeholderTextColor={c.textMuted}
                accessibilityLabel={t('Search an area')}
                autoFocus
                autoCorrect={false}
                style={[styles.input, { fontFamily: Type.body.fontFamily, color: c.text }]}
              />
              {query ? (
                <Bouncy onPress={() => setQuery('')} hitSlop={12} accessibilityLabel={t('Clear search')}>
                  <Ionicons name="close-circle" size={20} color={c.textMuted} />
                </Bouncy>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          elsewhere.length ? null : (
            <Text style={[Type.body, styles.empty, { color: c.textMuted }]}>
              {t('No area called “{query}”. Try the neighbourhood name.', { query: query.trim() })}
            </Text>
          )
        }
        renderItem={({ item: [area, info] }) => (
          <AreaRow
            name={placeName(area)}
            detail={plural(info.count, '{n} flat', '{n} flats') + ' · ' + t('from {rent}', { rent: formatRentFull(info.from) })}
            onPress={() => choose(area, info.lat, info.lng)}
          />
        )}
        ListFooterComponent={
          elsewhere.length ? (
            <View>
              <Text style={[Type.title, styles.section, { color: c.text }]}>{t('Neighbourhoods')}</Text>
              {elsewhere.map((area) => (
                <AreaRow
                  key={area.name}
                  name={placeName(area.name)}
                  bangla={getLanguage() === 'bn' ? area.name : area.bangla}
                  detail={area.count ? t('{n} close by', { n: area.count }) : t('Nothing listed yet')}
                  onPress={() => choose(area.name, area.lat, area.lng)}
                />
              ))}
            </View>
          ) : null
        }
      />
    </View>
  );
}

function AreaRow({
  name,
  bangla,
  detail,
  onPress,
}: {
  name: string;
  bangla?: string;
  detail: string;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Bouncy onPress={onPress} scaleTo={0.985} style={[styles.row, { borderBottomColor: c.border }]}>
      <Text style={[Type.label, { color: c.text }]}>{name}</Text>
      {bangla ? <Text style={[styles.bangla, { color: c.textMuted }]}>{bangla}</Text> : null}
      <Text style={[Type.caption, styles.detail, { color: c.textMuted }]} numberOfLines={1}>
        {detail}
      </Text>
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingBottom: Space.md, paddingTop: Space.xl + Space.xs },
  field: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  input: { flex: 1, fontSize: 17, paddingVertical: Space.md },
  section: { marginTop: Space.xl, marginBottom: Space.xs },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bangla: { fontFamily: Font.bangla, fontSize: 13, lineHeight: 21 },
  detail: { flex: 1, textAlign: 'right' },
  empty: { textAlign: 'center', paddingVertical: Space.xxl },
});
