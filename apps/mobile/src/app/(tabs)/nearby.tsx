import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HangingSign } from '@/components/hanging-sign';
import { ListingRow } from '@/components/listing-row';
import { Bouncy } from '@/components/bouncy';
import { Button, Segmented } from '@/components/ui/kit';
import { WalkRadar } from '@/components/walk-radar';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { openDirections } from '@/lib/directions';
import { type Listing, distanceMeters, formatDistance } from '@/lib/listings';
import { plural, t } from '@/lib/i18n';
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

function walkMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / WALK_METRES_PER_MIN));
}

export default function NearbyScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const router = useRouter();

  const { matchingListings, loading, refresh } = useStore();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  /** False once the system will no longer show the permission prompt. */
  const [canAsk, setCanAsk] = useState(true);
  const [radius, setRadius] = useState<Radius_>(1000);
  const watcher = useRef<Location.LocationSubscription | null>(null);

  /**
   * `ask` is only true from the button. Opening the tab checks quietly, so the
   * explanation on screen is read before the system prompt covers it.
   */
  const start = useCallback(async (ask: boolean) => {
    setStatus('loading');

    if (!(await Location.hasServicesEnabledAsync())) {
      setStatus('disabled');
      return;
    }

    const { status: permission, canAskAgain } = ask
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();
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
      start(false);
      return () => {
        watcher.current?.remove();
        watcher.current = null;
      };
    }, [start])
  );

  const nearby = useMemo<Ranked[]>(() => {
    if (!coords) return [];

    return matchingListings
      .map((listing) => ({
        ...listing,
        meters: distanceMeters(coords.lat, coords.lng, listing.lat, listing.lng),
      }))
      .filter((listing) => listing.meters <= radius)
      .sort((a, b) => a.meters - b.meters);
  }, [matchingListings, coords, radius]);

  if (status !== 'ready') {
    const loadingFix = status === 'loading';
    const askable = canAsk && status === 'denied';

    return (
      <View style={[styles.gate, { backgroundColor: c.canvas, paddingTop: insets.top }]}>
        <WalkRadar />
        <View style={{ gap: Space.sm }}>
          <Text style={[Type.display, styles.centered, { color: c.text }]}>
            {loadingFix
              ? t('Finding you…')
              : status === 'disabled'
                ? t('Location is off')
                : t('See what’s a walk away')}
          </Text>
          <Text style={[Type.body, styles.centered, { color: c.textMuted }]}>
            {loadingFix
              ? t('This can take a few seconds between tall buildings.')
              : status === 'disabled'
                ? t('Turn on location services to list the flats around you.')
                : t('Allow location to list flats by how many minutes away they are on foot.')}
          </Text>
        </View>
        {loadingFix ? null : (
          <View style={{ gap: Space.xs }}>
            <Button
              label={askable ? t('Use my location') : t('Open settings')}
              icon={askable ? 'locate' : 'settings'}
              onPress={() => void (askable ? start(true) : Linking.openSettings())}
            />
            {/* Never a dead end: the map answers the same question without
                needing to know where you are standing. */}
            <Button label={t('Browse the map')} variant="plain" onPress={() => router.navigate('/(tabs)')} />
          </View>
        )}
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: c.canvas }}
      data={nearby}
      keyExtractor={(item) => item.id}
      showsVerticalScrollIndicator={false}
      refreshing={loading}
      onRefresh={refresh}
      progressViewOffset={insets.top}
      contentContainerStyle={{
        paddingHorizontal: Space.xl,
        paddingTop: insets.top + Space.lg,
        paddingBottom: tabBar + Space.xxl,
        gap: Space.lg,
      }}
      ListHeaderComponent={
        <View style={{ gap: Space.lg, paddingBottom: Space.sm }}>
          <View>
            <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
              {nearby.length
                ? plural(nearby.length, '{n} flat on foot', '{n} flats on foot')
                : t('Around you')}
            </Text>
            <Text style={[Type.body, { color: c.textMuted }]}>
              {t('Up to {n} minutes’ walk, nearest first', { n: walkMinutes(radius) })}
            </Text>
          </View>
          <Segmented
            value={radius}
            onChange={setRadius}
            options={RADIUS_OPTIONS.map((option) => ({ key: option, label: formatDistance(option) }))}
          />
          <Bouncy
            onPress={() => router.push('/snap')}
            scaleTo={0.985}
            style={[styles.snap, { backgroundColor: c.brand }]}>
            <Ionicons name="camera" size={22} color={c.onBrand} />
            <View style={{ flex: 1 }}>
              <Text style={[Type.label, { color: c.onBrand }]}>{t('See a sign on a gate?')}</Text>
              <Text style={[Type.caption, { color: c.onBrand }]}>{t('Snap it, and it goes on the map')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.onBrand} />
          </Bouncy>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <HangingSign width={190} cord={48} tone="surface">
            <Text style={[Type.title, { color: c.text }]}>{t('No signs here')}</Text>
          </HangingSign>
          <Text style={[Type.body, styles.centered, { color: c.textMuted }]}>
            {t('Nothing you’re looking for within {distance}.', { distance: formatDistance(radius) })}
          </Text>
          <Button
            label={t('Alert me about this spot')}
            icon="notifications"
            onPress={() => router.push(`/alerts?lat=${coords?.lat}&lng=${coords?.lng}`)}
          />
        </View>
      }
      renderItem={({ item }) => (
        <ListingRow
          listing={item}
          onPress={() => router.push(`/listing/${item.id}`)}
          note={
            <View style={styles.walk}>
              <Ionicons name="walk" size={16} color={c.text} />
              <Text style={[Type.label, { color: c.text }]}>{t('{n} min', { n: walkMinutes(item.meters) })}</Text>
              <Text style={[Type.caption, { color: c.textMuted }]}>{formatDistance(item.meters)}</Text>
            </View>
          }
          trailing={
            <Bouncy
              onPress={() => openDirections(item.lat, item.lng)}
              accessibilityLabel={t('Walking directions to {title}', { title: item.title })}
              style={[styles.go, { backgroundColor: c.brand }]}>
              <Ionicons name="navigate" size={19} color={c.onBrand} />
            </Bouncy>
          }
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  gate: { flex: 1, justifyContent: 'center', gap: Space.xl, padding: Space.xl, paddingBottom: 90 },
  centered: { textAlign: 'center' },
  empty: { alignItems: 'center', gap: Space.lg, paddingTop: Space.xl },
  snap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.lg,
  },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  go: {
    width: 46,
    height: 46,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
