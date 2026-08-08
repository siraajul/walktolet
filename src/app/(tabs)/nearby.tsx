import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { ListingPhoto } from '@/components/listing-photo';
import { Radius, Shadow, Space, Type, useTheme } from '@/constants/design';
import { openDirections } from '@/lib/directions';
import {
  type Listing,
  distanceMeters,
  formatDistance,
  formatRentFull,
} from '@/lib/listings';
import { useStore } from '@/lib/store';

/**
 * The walking screen. You are standing on a road — what is free within a few
 * minutes' walk? This replaces the behaviour the app exists to kill: pacing a
 * neighbourhood reading To-Let signs off gates.
 */
const RADIUS_OPTIONS = [500, 1000, 3000] as const;
type Radius_ = (typeof RADIUS_OPTIONS)[number];

/** Average walking pace in Dhaka, allowing for traffic and crossings. */
const WALK_METRES_PER_MIN = 70;

type Ranked = Listing & { meters: number };
type Status = 'loading' | 'ready' | 'denied' | 'disabled';

export default function NearbyScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { availableListings } = useStore();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  /** False once the system will no longer show the permission prompt. */
  const [canAsk, setCanAsk] = useState(true);
  const [radius, setRadius] = useState<Radius_>(1000);
  const watcher = useRef<Location.LocationSubscription | null>(null);

  const start = useCallback(async () => {
    setStatus('loading');

    if (!(await Location.hasServicesEnabledAsync())) {
      setStatus('disabled');
      return;
    }

    const { status: permission, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    if (permission !== 'granted') {
      // Once Android records a permanent denial the request returns without
      // ever showing a prompt, so "Try again" becomes a button that silently
      // does nothing. Remember which case this is and offer Settings instead.
      setCanAsk(canAskAgain);
      setStatus('denied');
      return;
    }

    // Seed from the last known fix so the list is not blank while GPS locks —
    // matters when you are walking between buildings.
    const last = await Location.getLastKnownPositionAsync();
    if (last) {
      setCoords({ lat: last.coords.latitude, lng: last.coords.longitude });
      setStatus('ready');
    }

    watcher.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, distanceInterval: 20, timeInterval: 5000 },
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setStatus('ready');
      }
    );
  }, []);

  /** Track only while the tab is on screen — a background watch drains battery. */
  useFocusEffect(
    useCallback(() => {
      start();
      return () => {
        watcher.current?.remove();
        watcher.current = null;
      };
    }, [start])
  );

  const nearby = useMemo<Ranked[]>(() => {
    if (!coords) return [];

    return availableListings.map((listing) => ({
      ...listing,
      meters: distanceMeters(coords.lat, coords.lng, listing.lat, listing.lng),
    }))
      .filter((listing) => listing.meters <= radius)
      .sort((a, b) => a.meters - b.meters);
  }, [availableListings, coords, radius]);

  if (status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <ActivityIndicator color={c.brand} />
        <Text style={[Type.body, { color: c.textMuted }]}>Finding your location…</Text>
      </View>
    );
  }

  if (status === 'denied' || status === 'disabled') {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <View style={[styles.emptyIcon, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="location-outline" size={30} color={c.brandStrong} />
        </View>
        <Text style={[Type.title, { color: c.text }]}>
          {status === 'disabled' ? 'Location is turned off' : 'Location permission needed'}
        </Text>
        <Text style={[Type.body, styles.centerText, { color: c.textMuted }]}>
          {status === 'disabled'
            ? 'Turn on location services to see flats on the streets around you.'
            : 'Nearby shows to-let flats within walking distance of where you stand.'}
        </Text>
        {canAsk && status !== 'disabled' ? (
          <Bouncy onPress={start} haptic="medium" style={[styles.cta, { backgroundColor: c.brand }]}>
            <Text style={[Type.label, { color: c.onBrand }]}>Allow location</Text>
          </Bouncy>
        ) : (
          <Bouncy
            onPress={() => Linking.openSettings()}
            haptic="medium"
            style={[styles.cta, { backgroundColor: c.brand }]}>
            <Text style={[Type.label, { color: c.onBrand }]}>Open settings</Text>
          </Bouncy>
        )}

        {/* Never a dead end: the map answers the same question without
            needing to know where you are standing. */}
        <Bouncy onPress={() => router.replace('/(tabs)')} haptic="none" style={styles.secondary}>
          <Text style={[Type.label, { color: c.brandStrong }]}>Browse the map instead</Text>
        </Bouncy>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={{ paddingTop: insets.top + Space.md, paddingHorizontal: Space.xl }}>
        <Text style={[Type.display, { color: c.text }]}>Around you</Text>
        <Text style={[Type.body, { color: c.textMuted }]}>
          {nearby.length} available within {formatDistance(radius)}
        </Text>

        <View style={styles.chips}>
          {RADIUS_OPTIONS.map((option) => {
            const active = option === radius;
            return (
              <Bouncy
                key={option}
                onPress={() => setRadius(option)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? c.brand : c.surface,
                    borderColor: active ? c.brand : c.border,
                  },
                ]}>
                <Text style={[Type.label, { color: active ? c.onBrand : c.text }]}>
                  {formatDistance(option)}
                </Text>
              </Bouncy>
            );
          })}
        </View>
      </View>

      <FlatList
        data={nearby}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: Space.xl,
          paddingTop: Space.lg,
          paddingBottom: insets.bottom + 100,
          gap: Space.md,
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: c.surfaceSunken }]}>
              <Ionicons name="walk-outline" size={28} color={c.textMuted} />
            </View>
            <Text style={[Type.label, { color: c.text }]}>
              Nothing within {formatDistance(radius)}
            </Text>
            <Text style={[Type.caption, styles.centerText, { color: c.textMuted }]}>
              Try a wider radius, or check the map for the whole city.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Bouncy
            onPress={() => router.push(`/listing/${item.id}`)}
            haptic="none"
            style={[styles.row, Shadow.card, { backgroundColor: c.surface }]}>
            <ListingPhoto listing={item} style={styles.thumb} iconSize={24} showArea={false} />

            <View style={styles.rowMain}>
              <Text style={[Type.price, { color: c.text }]}>{formatRentFull(item.rent)}</Text>
              <Text style={[Type.label, { color: c.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
                {item.area} · {item.beds} bed · {item.baths} bath
              </Text>

              <View style={[styles.walkChip, { backgroundColor: c.brandSoft }]}>
                <Ionicons name="walk" size={13} color={c.brandStrong} />
                <Text style={[Type.caption, { color: c.brandStrong }]}>
                  {formatDistance(item.meters)} ·{' '}
                  {Math.max(1, Math.round(item.meters / WALK_METRES_PER_MIN))} min
                </Text>
              </View>
            </View>

            <Bouncy
              onPress={() => openDirections(item.lat, item.lng)}
              hitSlop={10}
              style={[styles.go, { backgroundColor: c.brand }]}>
              <Ionicons name="navigate" size={17} color={c.onBrand} />
            </Bouncy>
          </Bouncy>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.sm, padding: Space.xl },
  centerText: { textAlign: 'center' },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.sm,
  },
  secondary: { paddingVertical: Space.md, alignItems: 'center' },
  cta: {
    marginTop: Space.md,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.md,
    borderRadius: Radius.md,
  },
  chips: { flexDirection: 'row', gap: Space.sm, marginTop: Space.lg },
  chip: {
    paddingHorizontal: Space.lg,
    paddingVertical: Space.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  empty: { alignItems: 'center', paddingTop: Space.xxl, gap: Space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.lg,
    padding: Space.md,
    gap: Space.md,
  },
  thumb: { width: 76, height: 76, borderRadius: Radius.md },
  rowMain: { flex: 1, gap: 2 },
  walkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: Space.sm,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    marginTop: Space.xs,
  },
  go: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
