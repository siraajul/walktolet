import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { formatRentFull } from '@/lib/listings';
import { useStore } from '@/lib/store';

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
      .filter(([area]) => !q || area.toLowerCase().includes(q))
      .sort((a, b) => b[1].count - a[1].count);
  }, [availableListings, query]);

  const choose = (area: string, lat: number, lng: number) => {
    setFocus({ label: area, lat, lng });
    router.back();
  };

  return (
    <View style={[styles.container, { backgroundColor: c.canvas }]}>
      <FlatList
        data={areas}
        keyExtractor={([area]) => area}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: Space.xxl }}
        /* The field lives in the list header so the two share one layout pass.
           As siblings, the sheet's constrained height let the list draw over
           the field on iOS. Sticky keeps it pinned while results scroll. */
        stickyHeaderIndices={[0]}
        ListHeaderComponent={
          <View style={[styles.header, { backgroundColor: c.canvas }]}>
            <View style={[styles.field, { backgroundColor: c.surfaceSunken }]}>
              <Ionicons name="search" size={18} color={c.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search area in Dhaka"
                placeholderTextColor={c.textMuted}
                autoFocus
                style={[Type.body, { color: c.text, flex: 1, paddingVertical: Space.md }]}
              />
              {query ? (
                <Bouncy onPress={() => setQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={c.textMuted} />
                </Bouncy>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <Text style={[Type.caption, styles.empty, { color: c.textMuted }]}>
            {query ? `No listings in an area matching “${query}”.` : 'No areas yet.'}
          </Text>
        }
        renderItem={({ item: [area, info] }) => (
          <Bouncy
            onPress={() => choose(area, info.lat, info.lng)}
            haptic="none"
            style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: c.brandSoft }]}>
              <Ionicons name="location" size={17} color={c.brandStrong} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[Type.label, { color: c.text }]}>{area}</Text>
              <Text style={[Type.caption, { color: c.textMuted }]}>
                {info.count} flat{info.count === 1 ? '' : 's'} · from {formatRentFull(info.from)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={c.textMuted} />
          </Bouncy>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: Space.lg, paddingTop: Space.lg },
  header: { paddingBottom: Space.sm },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.md, paddingVertical: Space.md },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { textAlign: 'center', paddingVertical: Space.xxl },
});
