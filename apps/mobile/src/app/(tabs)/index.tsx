import { Ionicons } from '@expo/vector-icons';
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  type GeoJSONSourceRef,
  Layer,
  Map,
  Marker,
  type PressEventWithFeatures,
  UserLocation,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { CARD_HEIGHT, ListingCard } from '@/components/listing-card';
import { PricePin } from '@/components/price-pin';
import { SignPin } from '@/components/sign-pin';
import { SkeletonCard } from '@/components/skeleton';
import { Button, Chip, IconButton } from '@/components/ui/kit';
import { Radius, Shadow, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import { staggerDelay } from '@/constants/motion';
import { useLocationAllowed } from '@/hooks/use-location-allowed';
import { type PinPhase, usePinDrop } from '@/hooks/use-pin-drop';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useCommunity } from '@/lib/community';
import { countActiveFilters, type Filters, formatBudget, NO_FILTERS } from '@/lib/filters';
import { distanceMeters, type Listing, type Place, toFeatureCollection } from '@/lib/listings';
import { comparableFlats, flatsIn, rentRange } from '@/lib/rents';
import { msg, t } from '@/lib/i18n';
import { placeName } from '@/lib/places';
import { signMatches } from '@/lib/signs';
import { useStore } from '@/lib/store';

const DHAKA: [number, number] = [90.4074, 23.7806];
const CARD_GAP = 10;
/** Boards are real views, so they wait until few enough fit on screen. */
const PIN_ZOOM = 12.5;

/** The filters worth one tap. Everything else lives in the sheet. */
const QUICK: { label: string; on: (f: Filters) => boolean; set: (on: boolean) => Partial<Filters> }[] = [
  {
    label: msg('Family'),
    on: (f) => f.tenantType === 'family',
    set: (on) => ({ tenantType: on ? 'family' : 'any' }),
  },
  {
    label: msg('Bachelor'),
    on: (f) => f.tenantType === 'bachelor',
    set: (on) => ({ tenantType: on ? 'bachelor' : 'any' }),
  },
  { label: msg('No broker'), on: (f) => f.ownerOnly, set: (on) => ({ ownerOnly: on }) },
  { label: msg('1 month advance'), on: (f) => f.lowAdvance, set: (on) => ({ lowAdvance: on }) },
  { label: msg('3+ beds'), on: (f) => f.minBeds >= 3, set: (on) => ({ minBeds: on ? 3 : 0 }) },
];

/**
 * The same drop for the zoomed-out dots, which the map engine draws itself.
 * It can only move a whole layer, so these fall together.
 */
function layerDrop(phase: PinPhase) {
  const up = phase === 'raised' || phase === 'poised';
  const translate: [number, number] = [0, up ? -44 : 0];
  const opacity = up ? 0 : 1;
  // The map applies a layer's keys in no fixed order, so a value that changes
  // together with its timing can move on the old timing: on iOS the circles
  // jumped while their prices fell. Timing therefore changes a phase early.
  // Lifting is instant: nobody should see the old answer float away.
  const timed = phase === 'poised' || phase === 'falling';
  const move = { duration: timed ? 420 : 0, delay: 0 };
  const fade = { duration: timed ? 160 : 0, delay: 0 };
  return {
    circle: {
      'circle-translate': translate,
      'circle-translate-transition': move,
      'circle-opacity': opacity,
      'circle-opacity-transition': fade,
      'circle-stroke-opacity': opacity,
      'circle-stroke-opacity-transition': fade,
    },
    text: {
      'text-translate': translate,
      'text-translate-transition': move,
      'text-opacity': opacity,
      'text-opacity-transition': fade,
    },
    // Opacity alone left the old cluster numbers hanging for a moment without
    // their circles. Hiding the layers takes everything away at once.
    layout: { visibility: up ? ('none' as const) : ('visible' as const) },
  };
}

export default function MapScreen() {
  const c = useTheme();
  const mapStyle = useMapStyle();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(340, width - 56);

  const {
    availableListings,
    matchingListings,
    ready,
    loading,
    error,
    usingSamples,
    refresh,
    filters,
    setFilters,
    focus: searchFocus,
    setFocus,
  } = useStore();

  const { signs, anchor } = useCommunity();
  const [locationAllowed, recheckLocation] = useLocationAllowed();

  const camera = useRef<CameraRef>(null);
  const source = useRef<GeoJSONSourceRef>(null);
  const rail = useRef<FlatList<Listing>>(null);
  /** Map centre, so "alert me about this area" needs no address typing. */
  const center = useRef<[number, number]>(DHAKA);
  /**
   * True until a finger moves the rail, and again whenever the app moves it.
   * Only a swipe should steer the map; otherwise the first card would drag it.
   */
  const steering = useRef(true);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(11);
  /** The place last searched for, or picked in onboarding. */
  const [area, setArea] = useState<Place | null>(null);
  const showPins = zoom >= PIN_ZOOM;
  const activeFilters = countActiveFilters(filters);

  /** Search and onboarding set a target area; fly there once, then clear it. */
  useEffect(() => {
    if (!searchFocus) return;
    // A beat for the map to exist when arriving straight from onboarding.
    const timer = setTimeout(() => {
      camera.current?.flyTo({ center: [searchFocus.lng, searchFocus.lat], zoom: 13.5, duration: 1200 });
      setArea(searchFocus);
      rail.current?.scrollToOffset({ offset: 0, animated: false });
      setFocus(null);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchFocus, setFocus]);

  // Having asked for an area, the first card should be a flat in it.
  const listings = useMemo(() => {
    if (!area) return matchingListings;
    const from = (listing: Listing) => distanceMeters(area.lat, area.lng, listing.lat, listing.lng);
    return [...matchingListings].sort((a, b) => from(a) - from(b));
  }, [area, matchingListings]);

  /** Lowest and highest rent for the place named in the search bar. */
  const rents = useMemo(
    () => rentRange(flatsIn(comparableFlats(availableListings, filters, anchor), area)),
    [area, availableListings, filters, anchor]
  );

  const phase = usePinDrop(listings, usePathname() === '/');
  const drop = layerDrop(phase);

  /** Boards people photographed. Not flats, so they stay out of the counts. */
  const boards = useMemo(() => signs.filter((sign) => signMatches(sign, filters, anchor)), [signs, filters, anchor]);

  const shape = useMemo(() => toFeatureCollection(listings), [listings]);

  const select = (listing: Listing, index: number) => {
    setSelectedId(listing.id);
    steering.current = true;
    rail.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    camera.current?.easeTo({
      center: [listing.lng, listing.lat],
      zoom: Math.max(zoom, 14),
      duration: 400,
    });
  };

  const pressSource = async (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
    const feature = event.nativeEvent.features[0];
    if (!feature) return;

    // A cluster opens up; tapping one used to do nothing at all.
    if (feature.properties?.point_count && feature.geometry.type === 'Point') {
      const [lng, lat] = feature.geometry.coordinates;
      const target = await source.current
        ?.getClusterExpansionZoom(Number(feature.properties.cluster_id))
        .catch(() => zoom + 2);
      camera.current?.easeTo({ center: [lng, lat], zoom: (target ?? zoom + 2) + 0.2, duration: 450 });
      return;
    }

    const index = listings.findIndex((listing) => listing.id === feature.properties?.id);
    if (index >= 0) select(listings[index], index);
  };

  /**
   * Swiping the rail drives the map, so the two stay in sync both ways.
   *
   * FlatList throws if onViewableItemsChanged changes identity, so the handler
   * has to be stable, but it also needs current state. A ref updated by an
   * effect gives both without reading `.current` during render.
   */
  const onViewable = ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (steering.current) return;
    const listing = viewableItems[0]?.item as Listing | undefined;
    if (!listing) return;

    setSelectedId(listing.id);
    camera.current?.easeTo({ center: [listing.lng, listing.lat], duration: 350 });
  };
  const onViewableRef = useRef(onViewable);
  useEffect(() => {
    onViewableRef.current = onViewable;
  });
  const handleViewable = useCallback(
    (info: { viewableItems: ViewToken[] }) => onViewableRef.current(info),
    []
  );

  const locateMe = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('Location is off'), t('Allow location in Settings to centre the map on you.'));
      return;
    }
    recheckLocation();
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setArea(null);
    camera.current?.flyTo({ center: [position.coords.longitude, position.coords.latitude], zoom: 15 });
  };

  const createAlert = () =>
    router.push(`/alerts?lat=${center.current[1]}&lng=${center.current[0]}`);

  const offline = Boolean(error);

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={mapStyle}
        attribution
        attributionPosition={{ top: insets.top + 122, right: 12 }}
        logo={false}
        onRegionDidChange={(event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
          center.current = event.nativeEvent.center;
          setZoom(event.nativeEvent.zoom);
        }}>
        <Camera ref={camera} initialViewState={{ center: DHAKA, zoom: 11 }} />
        {locationAllowed ? <UserLocation /> : null}

        <GeoJSONSource
          ref={source}
          id="listings"
          data={shape}
          cluster
          clusterRadius={46}
          clusterMaxZoom={Math.floor(PIN_ZOOM)}
          onPress={pressSource}>
          <Layer
            id="cluster-circle"
            type="circle"
            source="listings"
            maxzoom={PIN_ZOOM}
            filter={['has', 'point_count']}
            layout={drop.layout}
            paint={{
              'circle-color': c.brand,
              'circle-radius': ['step', ['get', 'point_count'], 19, 5, 24, 20, 30],
              'circle-stroke-width': 3,
              'circle-stroke-color': c.board,
              ...drop.circle,
            }}
          />
          <Layer
            id="cluster-count"
            type="symbol"
            source="listings"
            maxzoom={PIN_ZOOM}
            filter={['has', 'point_count']}
            layout={{
              'text-field': ['get', 'point_count_abbreviated'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 14,
              'text-allow-overlap': true,
              ...drop.layout,
            }}
            paint={{ 'text-color': c.onBrand, ...drop.text }}
          />
          {/* Zoomed out, a lone flat is a dot of board with its price on it. */}
          <Layer
            id="pin-body"
            type="circle"
            source="listings"
            maxzoom={PIN_ZOOM}
            filter={['!', ['has', 'point_count']]}
            layout={drop.layout}
            paint={{
              'circle-color': ['case', ['==', ['get', 'id'], selectedId ?? ''], c.brand, c.board],
              'circle-radius': 19,
              'circle-stroke-width': 2,
              'circle-stroke-color': c.surface,
              ...drop.circle,
            }}
          />
          <Layer
            id="pin-label"
            type="symbol"
            source="listings"
            maxzoom={PIN_ZOOM}
            filter={['!', ['has', 'point_count']]}
            layout={{
              'text-field': ['get', 'label'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 11.5,
              'text-allow-overlap': true,
              ...drop.layout,
            }}
            paint={{
              'text-color': ['case', ['==', ['get', 'id'], selectedId ?? ''], c.onBrand, c.onBoard],
              ...drop.text,
            }}
          />
        </GeoJSONSource>

        {showPins
          ? listings.map((listing, index) => (
              <Marker
                key={listing.id}
                id={`pin-${listing.id}`}
                lngLat={[listing.lng, listing.lat]}
                anchor="bottom"
                onPress={() => select(listing, index)}>
                <PricePin
                  listing={listing}
                  selected={listing.id === selectedId}
                  colors={c}
                  phase={phase}
                  delay={staggerDelay(index)}
                />
              </Marker>
            ))
          : null}

        {boards.map((sign) => (
          <Marker
            key={sign.id}
            id={`sign-${sign.id}`}
            lngLat={[sign.lng, sign.lat]}
            anchor="bottom"
            onPress={() => router.push(`/sign/${sign.id}`)}>
            <SignPin sign={sign} colors={c} />
          </Marker>
        ))}
        {anchor ? (
          <Marker id="anchor" lngLat={[anchor.lng, anchor.lat]} onPress={() => router.push('/anchor')}>
            <View style={[styles.anchor, Shadow.card, { backgroundColor: c.brand, borderColor: c.onBrand }]}>
              <Ionicons name="flag" size={15} color={c.onBrand} />
            </View>
          </Marker>
        ) : null}
      </Map>

      <View style={[styles.top, { paddingTop: insets.top + Space.sm }]} pointerEvents="box-none">
        <View style={styles.searchRow}>
          <Bouncy
            onPress={() => router.push('/search')}
            accessibilityLabel={t('Search areas and flats')}
            style={[styles.search, Shadow.float, { backgroundColor: c.surface }]}>
            <Ionicons name="search" size={20} color={c.text} />
            <View style={{ flex: 1 }}>
              <Text style={[Type.label, { color: c.text }]} numberOfLines={1}>
                {area ? placeName(area.label) : t('All of Dhaka')}
              </Text>
              <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
                {filters.maxRent === null
                  ? formatBudget(null)
                  : t('{rent} or less', { rent: formatBudget(filters.maxRent) })}
              </Text>
            </View>
          </Bouncy>
          <IconButton
            icon="options"
            label={t('Filters')}
            badge={activeFilters}
            onPress={() => router.push('/filters')}
            style={styles.filterButton}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          <Chip
            label={anchor ? t('Near {place}', { place: placeName(anchor.label) }) : t('Near my work')}
            active={Boolean(anchor) && filters.withinKm !== null}
            raised
            onPress={() => {
              if (!anchor) return router.push('/anchor');
              setFilters({ withinKm: filters.withinKm === null ? 5 : null });
              setSelectedId(null);
            }}
          />
          {QUICK.map((quick) => {
            const active = quick.on(filters);
            return (
              <Chip
                key={quick.label}
                label={t(quick.label)}
                active={active}
                raised
                onPress={() => {
                  setFilters(quick.set(!active));
                  setSelectedId(null);
                }}
              />
            );
          })}
        </ScrollView>

        {availableListings.length ? (
          <Bouncy
            onPress={() =>
              router.push(
                area ? { pathname: '/rents', params: { ...area } } : { pathname: '/rents' }
              )
            }
            hitSlop={{ top: 4, bottom: 6 }}
            accessibilityLabel={
              !rents
                ? t('Compare rents by area')
                : rents.count === 1
                  ? `${t('Only flat here')}, ${formatBudget(rents.low.rent)}`
                  : t('Lowest rent {low}, highest {high}', {
                      low: formatBudget(rents.low.rent),
                      high: formatBudget(rents.high.rent),
                    })
            }
            accessibilityHint={t('Opens rents for this area')}
            style={[styles.rents, Shadow.card, { backgroundColor: c.surface }]}>
            <Ionicons name="stats-chart" size={14} color={c.text} />
            <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
              {!rents ? (
                t('Compare rents by area')
              ) : rents.count === 1 ? (
                <>
                  {t('Only flat here')} <Text style={[Type.micro, { color: c.text }]}>{formatBudget(rents.low.rent)}</Text>
                </>
              ) : (
                <>
                  {t('Lowest')} <Text style={[Type.micro, { color: c.text }]}>{formatBudget(rents.low.rent)}</Text>
                  {'   '}{t('Highest')} <Text style={[Type.micro, { color: c.text }]}>{formatBudget(rents.high.rent)}</Text>
                </>
              )}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={c.textMuted} />
          </Bouncy>
        ) : null}
      </View>

      <View
        style={[styles.bottom, { bottom: tabBar + Space.md }]}
        pointerEvents="box-none">
        <View style={styles.tools} pointerEvents="box-none">
          {offline ? (
            <Bouncy
              onPress={refresh}
              disabled={loading}
              style={[styles.pill, Shadow.float, { backgroundColor: c.danger }]}>
              <Ionicons name="cloud-offline" size={17} color={c.canvas} />
              <Text style={[Type.label, { color: c.canvas }]}>
                {loading ? t('Retrying…') : usingSamples ? t('Offline: sample flats') : t('Offline. Retry')}
              </Text>
            </Bouncy>
          ) : (
            <Bouncy
              onPress={createAlert}
              style={[styles.pill, Shadow.float, { backgroundColor: c.surface }]}>
              <Ionicons name="notifications" size={17} color={c.text} />
              <Text style={[Type.label, { color: c.text }]}>{t('Alert me here')}</Text>
            </Bouncy>
          )}
          <View style={{ flex: 1 }} />
          <IconButton icon="camera" label={t('Snap a To-Let sign')} onPress={() => router.push('/snap')} />
          <IconButton icon="locate" label={t('Centre on me')} onPress={locateMe} />
        </View>

        {/* Until the first read lands, the rail shows the shape of the answer.
            An empty map is indistinguishable from "no flats here". */}
        {!ready && !listings.length ? (
          <View style={styles.skeletons} pointerEvents="none">
            <SkeletonCard width={cardWidth} />
            <SkeletonCard width={cardWidth} />
          </View>
        ) : listings.length ? (
          <FlatList
            ref={rail}
            data={listings}
            horizontal
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardWidth + CARD_GAP}
            decelerationRate="fast"
            contentContainerStyle={styles.rail}
            onScrollBeginDrag={() => {
              steering.current = false;
            }}
            onViewableItemsChanged={handleViewable}
            viewabilityConfig={VIEWABILITY}
            getItemLayout={(_, index) => ({
              length: cardWidth + CARD_GAP,
              offset: (cardWidth + CARD_GAP) * index,
              index,
            })}
            renderItem={({ item }) => (
              <ListingCard
                listing={item}
                selected={item.id === selectedId}
                width={cardWidth}
                onPress={() => router.push(`/listing/${item.id}`)}
              />
            )}
          />
        ) : (
          <View style={[styles.none, Shadow.card, { backgroundColor: c.surface }]}>
            <Text style={[Type.title, { color: c.text }]}>
              {activeFilters ? t('No flats match') : t('No flats listed yet')}
            </Text>
            <Text style={[Type.caption, { color: c.textMuted }]}>
              {activeFilters
                ? t('Loosen the filters, or set an alert for when one comes up.')
                : t('Set an alert and we’ll show you the first one here.')}
            </Text>
            <View style={styles.noneActions}>
              {activeFilters ? (
                <Button
                  label={t('Clear filters')}
                  variant="quiet"
                  style={styles.noneButton}
                  onPress={() => setFilters(NO_FILTERS)}
                />
              ) : null}
              <Button label={t('Alert me')} style={styles.noneButton} onPress={createAlert} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const VIEWABILITY = { itemVisiblePercentThreshold: 60 };

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0, gap: Space.md },
  searchRow: { flexDirection: 'row', gap: Space.sm, paddingHorizontal: Space.lg },
  search: {
    flex: 1,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.lg,
  },
  filterButton: { width: 56, height: 56, borderRadius: Radius.lg },
  chips: { paddingHorizontal: Space.lg, gap: Space.sm, paddingBottom: Space.md },
  rents: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    minHeight: 36,
    marginLeft: Space.lg,
    marginTop: -Space.md,
    paddingHorizontal: Space.md,
    borderRadius: Radius.pill,
  },
  bottom: { position: 'absolute', left: 0, right: 0 },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
  },
  anchor: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.pill,
  },
  rail: { paddingHorizontal: Space.lg, paddingVertical: Space.md, gap: CARD_GAP },
  skeletons: { flexDirection: 'row', gap: CARD_GAP, padding: Space.lg, paddingVertical: Space.md },
  none: {
    minHeight: CARD_HEIGHT,
    margin: Space.lg,
    marginVertical: Space.md,
    padding: Space.lg,
    gap: 4,
    borderRadius: Radius.lg,
  },
  noneActions: { flexDirection: 'row', gap: Space.sm, marginTop: Space.sm },
  noneButton: { flex: 1, minHeight: 46, paddingHorizontal: Space.md },
});
