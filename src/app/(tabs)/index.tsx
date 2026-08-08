import { Ionicons } from '@expo/vector-icons';
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map,
  type PressEventWithFeatures,
  UserLocation,
  ViewAnnotation,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  type NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
  type ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { ListingCard } from '@/components/listing-card';
import { SkeletonCard } from '@/components/skeleton';
import { PricePin } from '@/components/price-pin';
import { Radius, Shadow, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import { type Listing, isDirectFromOwner, toFeatureCollection } from '@/lib/listings';
import { useStore } from '@/lib/store';

const DHAKA: [number, number] = [90.4074, 23.7806];
const CARD_WIDTH = 248;
const CARD_GAP = 12;
/** Image (104) + body — keeps the locate button clear of the rail. */
const CARD_HEIGHT = 196;
const RAIL_OFFSET = 76;

type Filter = { key: string; label: string; test: (listing: Listing) => boolean };

const FILTERS: Filter[] = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'family', label: 'Family', test: (l) => l.tenantType !== 'bachelor' },
  { key: 'bachelor', label: 'Bachelor', test: (l) => l.tenantType !== 'family' },
  { key: 'budget', label: 'Under ৳20k', test: (l) => l.rent < 20000 },
  { key: 'owner', label: 'No broker', test: isDirectFromOwner },
  { key: 'advance', label: 'Advance ≤ 1mo', test: (l) => (l.advanceMonths ?? 99) <= 1 },
  { key: 'big', label: '3+ beds', test: (l) => l.beds >= 3 },
];

export default function MapScreen() {
  const c = useTheme();
  const mapStyle = useMapStyle();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const camera = useRef<CameraRef>(null);
  const rail = useRef<FlatList<Listing>>(null);
  /** Map centre, so "alert me about this area" needs no address typing. */
  const center = useRef<[number, number]>(DHAKA);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterKey, setFilterKey] = useState('all');
  /**
   * Pills are real views, so they only render once the map is close enough for
   * the count to stay small — clusters carry the wider zooms.
   */
  const [zoom, setZoom] = useState(11);
  const showPins = zoom >= 13.5;

  // Aliased: this screen already has a local focus() for selecting a pin.
  const { availableListings, ready, focus: searchFocus, setFocus } = useStore();

  /** Search sets a target area; fly there once, then clear it. */
  useEffect(() => {
    if (!searchFocus) return;
    camera.current?.flyTo({ center: [searchFocus.lng, searchFocus.lat], zoom: 14 });
    setFocus(null);
  }, [searchFocus, setFocus]);

  const listings = useMemo(() => {
    const filter = FILTERS.find((f) => f.key === filterKey) ?? FILTERS[0];
    return availableListings.filter(filter.test);
  }, [availableListings, filterKey]);

  const shape = useMemo(() => toFeatureCollection(listings), [listings]);

  const focus = (listing: Listing, index: number) => {
    setSelectedId(listing.id);
    rail.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    camera.current?.easeTo({ center: [listing.lng, listing.lat], zoom: 15, duration: 400 });
  };

  /** Clusters are excluded by the layer filter, so features here are always leaves. */
  const handlePress = (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
    const id = event.nativeEvent.features[0]?.properties?.id as string | undefined;
    const index = listings.findIndex((listing) => listing.id === id);
    if (index >= 0) focus(listings[index], index);
  };

  /**
   * Swiping the rail drives the map, so the two stay in sync both ways.
   *
   * FlatList throws if onViewableItemsChanged changes identity, so the handler
   * has to be stable — but it also needs the current listings. Keeping the
   * implementation in a ref updated by an effect gives both: the callback
   * passed down never changes, and it always calls the latest closure. The
   * previous version read `.current` during render, which is unsafe under
   * concurrent rendering because a render can be thrown away.
   */
  const onViewable = ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const listing = viewableItems[0]?.item as Listing | undefined;
    if (!listing) return;

    setSelectedId(listing.id);
    camera.current?.easeTo({ center: [listing.lng, listing.lat], duration: 300 });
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
    if (status !== 'granted') return;

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    camera.current?.flyTo({
      center: [position.coords.longitude, position.coords.latitude],
      zoom: 15,
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={mapStyle}
        attribution
        logo={false}
        onRegionDidChange={(event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
          center.current = event.nativeEvent.center;
          setZoom(event.nativeEvent.zoom);
        }}>
        <Camera ref={camera} initialViewState={{ center: DHAKA, zoom: 11 }} />
        <UserLocation />

        <GeoJSONSource
          id="listings"
          data={shape}
          cluster
          clusterRadius={52}
          clusterMaxZoom={14}
          onPress={handlePress}>
          {/* Soft halo behind clusters so they read against busy map detail */}
          <Layer
            id="cluster-halo"
            type="circle"
            source="listings"
            filter={['has', 'point_count']}
            paint={{
              'circle-color': c.brand,
              'circle-opacity': 0.18,
              'circle-radius': ['step', ['get', 'point_count'], 26, 5, 32, 20, 40],
            }}
          />
          <Layer
            id="cluster-circle"
            type="circle"
            source="listings"
            filter={['has', 'point_count']}
            paint={{
              'circle-color': c.brand,
              'circle-radius': ['step', ['get', 'point_count'], 17, 5, 22, 20, 28],
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#FFFFFF',
            }}
          />
          <Layer
            id="cluster-count"
            type="symbol"
            source="listings"
            filter={['has', 'point_count']}
            layout={{
              'text-field': ['get', 'point_count_abbreviated'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 13,
            }}
            paint={{ 'text-color': '#FFFFFF' }}
          />

          {/* Individual listing — the pin is the price */}
          <Layer
            id="pin-body"
            type="circle"
            source="listings"
            maxzoom={13.5}
            filter={['!', ['has', 'point_count']]}
            paint={{
              'circle-color': '#FFFFFF',
              'circle-radius': 19,
              'circle-stroke-width': 2,
              'circle-stroke-color': c.brand,
            }}
          />
          {/* Selected pin inverts to solid brand — drawn above the default body */}
          <Layer
            id="pin-selected"
            type="circle"
            source="listings"
            maxzoom={13.5}
            filter={['all', ['!', ['has', 'point_count']], ['==', ['get', 'id'], selectedId ?? '']]}
            paint={{
              'circle-color': c.brand,
              'circle-radius': 22,
              'circle-stroke-width': 3,
              'circle-stroke-color': '#FFFFFF',
            }}
          />
          <Layer
            id="pin-label"
            type="symbol"
            source="listings"
            maxzoom={13.5}
            filter={['!', ['has', 'point_count']]}
            layout={{
              'text-field': ['get', 'label'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 12,
              'text-allow-overlap': true,
            }}
            paint={{
              'text-color': [
                'case',
                ['==', ['get', 'id'], selectedId ?? ''],
                '#FFFFFF',
                c.brandStrong,
              ],
            }}
          />
        </GeoJSONSource>

        {showPins
          ? listings.map((listing, index) => (
              <ViewAnnotation
                key={listing.id}
                id={`pin-${listing.id}`}
                lngLat={[listing.lng, listing.lat]}
                anchor="bottom"
                onSelect={() => focus(listing, index)}>
                <PricePin listing={listing} selected={listing.id === selectedId} colors={c} />
              </ViewAnnotation>
            ))
          : null}
      </Map>

      {/* Floating search + filters */}
      <View style={[styles.top, { paddingTop: insets.top + Space.sm }]}>
        <Bouncy
          onPress={() => router.push('/search')}
          style={[styles.search, Shadow.float, { backgroundColor: c.surface }]}>
          <Ionicons name="search" size={18} color={c.textMuted} />
          <Text style={[Type.body, { color: c.textMuted, flex: 1 }]}>Search area in Dhaka</Text>
          <View style={[styles.searchCount, { backgroundColor: c.brandSoft }]}>
            <Text style={[Type.micro, { color: c.brandStrong }]}>{listings.length}</Text>
          </View>
        </Bouncy>

        <FlatList
          data={FILTERS}
          horizontal
          keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          renderItem={({ item }) => {
            const active = item.key === filterKey;
            return (
              <Bouncy
                onPress={() => {
                  setFilterKey(item.key);
                  setSelectedId(null);
                }}
                haptic="light"
                style={[
                  styles.chip,
                  Shadow.card,
                  { backgroundColor: active ? c.brand : c.surface },
                ]}>
                <Text style={[Type.label, { color: active ? c.onBrand : c.text }]}>
                  {item.label}
                </Text>
              </Bouncy>
            );
          }}
        />
      </View>

      {/* Before the first read lands, the rail shows the shape of the answer.
          An empty map is indistinguishable from "no flats here", which is the
          worst thing this screen can say when it simply has not loaded. */}
      {!ready ? (
        <View
          style={[styles.rail, styles.skeletonRail, { bottom: insets.bottom + RAIL_OFFSET }]}
          pointerEvents="none">
          <SkeletonCard width={CARD_WIDTH} />
          <SkeletonCard width={CARD_WIDTH} />
        </View>
      ) : null}

      <FlatList
        ref={rail}
        data={ready ? listings : []}
        horizontal
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + CARD_GAP}
        decelerationRate="fast"
        style={[styles.rail, { bottom: insets.bottom + RAIL_OFFSET }]}
        contentContainerStyle={{ paddingHorizontal: Space.lg, gap: CARD_GAP }}
        onViewableItemsChanged={handleViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        getItemLayout={(_, index) => ({
          length: CARD_WIDTH + CARD_GAP,
          offset: (CARD_WIDTH + CARD_GAP) * index,
          index,
        })}
        renderItem={({ item, index }) => (
          <ListingCard
            listing={item}
            selected={item.id === selectedId}
            width={CARD_WIDTH}
            index={index}
            onPress={() => router.push(`/listing/${item.id}`)}
          />
        )}
      />

      {/* Rendered after the rail so they paint above it */}
      <Bouncy
        onPress={locateMe}
        style={[
          styles.fab,
          Shadow.float,
          { backgroundColor: c.surface, bottom: insets.bottom + RAIL_OFFSET + CARD_HEIGHT + Space.md },
        ]}>
        <Ionicons name="locate" size={20} color={c.brandStrong} />
      </Bouncy>

      {/* Nothing free here today is the normal case — let them be told later. */}
      <Bouncy
        onPress={() =>
          router.push(`/alerts?lat=${center.current[1]}&lng=${center.current[0]}`)
        }
        style={[
          styles.alertFab,
          Shadow.float,
          {
            backgroundColor: c.brand,
            bottom: insets.bottom + RAIL_OFFSET + CARD_HEIGHT + Space.md + 52,
          },
        ]}>
        <Ionicons name="notifications-outline" size={17} color={c.onBrand} />
        <Text style={[Type.caption, { color: c.onBrand }]}>Alert me here</Text>
      </Bouncy>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0, gap: Space.md },
  search: {
    marginHorizontal: Space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    height: 48,
    borderRadius: Radius.pill,
  },
  searchCount: { paddingHorizontal: Space.sm, paddingVertical: 3, borderRadius: Radius.pill },
  chips: { paddingHorizontal: Space.lg, gap: Space.sm },
  chip: { paddingHorizontal: Space.lg, paddingVertical: Space.sm, borderRadius: Radius.pill },
  fab: {
    position: 'absolute',
    right: Space.lg,
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonRail: { flexDirection: 'row', gap: CARD_GAP, paddingHorizontal: Space.lg },
  rail: { position: 'absolute', left: 0, right: 0 },
  alertFab: {
    position: 'absolute',
    right: Space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    paddingHorizontal: Space.md,
    height: 40,
    borderRadius: Radius.pill,
  },
});
