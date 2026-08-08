import { Ionicons } from '@expo/vector-icons';
import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { CountUp } from '@/components/count-up';
import { ListingPhoto } from '@/components/listing-photo';
import { SaveButton } from '@/components/save-button';
import { Radius, Shadow, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import { callOwner, openDirections } from '@/lib/directions';
import {
  formatRentFull,
  freshnessLabel,
  isDirectFromOwner,
  isStale,
  moveInCost,
} from '@/lib/listings';
import { useStore } from '@/lib/store';

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const mapStyle = useMapStyle();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { listings } = useStore();
  const listing = listings.find((candidate) => candidate.id === id);

  if (!listing) {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <Text style={[Type.body, { color: c.textMuted }]}>This listing is no longer available.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <ListingPhoto
            listing={listing}
            style={styles.heroPhoto}
            iconSize={64}
            showArea={false}
            size="full"
          />
          {/* Stacked scrims stand in for a gradient — avoids pulling in a
              native linear-gradient module just for a fade. */}
          <View style={[styles.scrim, { opacity: 0.28 }]} />

          <Bouncy
            onPress={() => router.back()}
            style={[styles.back, Shadow.float, { top: insets.top + Space.sm, backgroundColor: c.surface }]}>
            <Ionicons name="chevron-back" size={22} color={c.text} />
          </Bouncy>

          <SaveButton
            listingId={listing.id}
            size={22}
            style={{ position: 'absolute', right: Space.lg, top: insets.top + Space.sm }}
          />

          <View style={styles.heroText}>
            <View style={[styles.heroBadge, { backgroundColor: c.brand }]}>
              <Text style={[Type.micro, { color: c.onBrand }]}>
                {listing.tenantType === 'any' ? 'FAMILY OR BACHELOR' : `${listing.tenantType.toUpperCase()} ONLY`}
              </Text>
            </View>
            <Text style={[Type.display, styles.heroPrice]}>{formatRentFull(listing.rent)}</Text>
            <Text style={[Type.body, styles.heroArea]}>{listing.area}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={[Type.title, { color: c.text }]}>{listing.title}</Text>

          <View style={styles.specs}>
            <Spec icon="bed-outline" label="Bedrooms" value={String(listing.beds)} />
            <Spec icon="water-outline" label="Bathrooms" value={String(listing.baths)} />
            <Spec icon="resize-outline" label="Size" value={`${listing.sizeSqft} sqft`} />
          </View>

          {/* Move-in cost: the number that decides whether a tenant can take
              the flat at all, and the one classifieds never publish. */}
          <Animated.View
            entering={FadeInDown.delay(120).springify().damping(16)}
            style={[styles.costCard, { backgroundColor: c.surfaceSunken }]}>
            <Animated.View entering={FadeInDown.delay(200)} style={styles.costRow}>
              <Text style={[Type.caption, { color: c.textMuted }]}>Monthly rent</Text>
              <Text style={[Type.label, { color: c.text }]}>{formatRentFull(listing.rent)}</Text>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(260)} style={styles.costRow}>
              <Text style={[Type.caption, { color: c.textMuted }]}>
                Advance ({listing.advanceMonths ?? 0} month
                {(listing.advanceMonths ?? 0) === 1 ? '' : 's'})
              </Text>
              <Text style={[Type.label, { color: c.text }]}>
                ৳{((listing.advanceMonths ?? 0) * listing.rent).toLocaleString('en-US')}
              </Text>
            </Animated.View>
            {listing.serviceCharge ? (
              <Animated.View entering={FadeInDown.delay(320)} style={styles.costRow}>
                <Text style={[Type.caption, { color: c.textMuted }]}>Service charge</Text>
                <Text style={[Type.label, { color: c.text }]}>
                  ৳{listing.serviceCharge.toLocaleString('en-US')}
                </Text>
              </Animated.View>
            ) : null}
            <View style={[styles.costTotal, { borderTopColor: c.border }]}>
              <Text style={[Type.label, { color: c.text }]}>Needed on move-in day</Text>
              <CountUp
                value={moveInCost(listing)}
                prefix="৳"
                delay={380}
                style={[Type.price, { color: c.brandStrong }]}
              />
            </View>
          </Animated.View>

          <View style={styles.badges}>
            {isDirectFromOwner(listing) ? (
              <View style={[styles.badgeRow, { backgroundColor: c.brandSoft }]}>
                <Ionicons name="shield-checkmark-outline" size={16} color={c.brandStrong} />
                <Text style={[Type.caption, { color: c.brandStrong }]}>
                  Direct from owner — no broker commission
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.badgeRow,
                { backgroundColor: isStale(listing) ? c.surfaceSunken : c.brandSoft },
              ]}>
              <Ionicons
                name={isStale(listing) ? 'alert-circle-outline' : 'checkmark-circle-outline'}
                size={16}
                color={isStale(listing) ? c.danger : c.brandStrong}
              />
              <Text
                style={[Type.caption, { color: isStale(listing) ? c.danger : c.brandStrong }]}>
                {freshnessLabel(listing)}
              </Text>
            </View>
          </View>

          <View style={[styles.available, { backgroundColor: c.brandSoft }]}>
            <Ionicons name="calendar-outline" size={18} color={c.brandStrong} />
            <Text style={[Type.label, { color: c.brandStrong }]}>
              Available from {listing.availableFrom}
              {listing.floor ? ` · ${listing.floor} floor` : ''}
            </Text>
          </View>

          <Text style={[Type.label, { color: c.textMuted, marginTop: Space.sm }]}>LOCATION</Text>
          <View style={[styles.mapCard, { borderColor: c.border }]}>
            <Map
              style={styles.map}
              mapStyle={mapStyle}
              logo={false}
              dragPan={false}
              touchZoom={false}
              doubleTapZoom={false}>
              <Camera initialViewState={{ center: [listing.lng, listing.lat], zoom: 16 }} />
              <GeoJSONSource
                id="listing"
                data={{
                  type: 'Feature',
                  geometry: { type: 'Point', coordinates: [listing.lng, listing.lat] },
                  properties: {},
                }}>
                <Layer
                  id="listing-halo"
                  type="circle"
                  source="listing"
                  paint={{ 'circle-color': c.brand, 'circle-opacity': 0.2, 'circle-radius': 26 }}
                />
                <Layer
                  id="listing-pin"
                  type="circle"
                  source="listing"
                  paint={{
                    'circle-color': c.brand,
                    'circle-radius': 11,
                    'circle-stroke-width': 3,
                    'circle-stroke-color': '#FFFFFF',
                  }}
                />
              </GeoJSONSource>
            </Map>
          </View>
        </View>
      </ScrollView>

      {/* Sticky actions — the two things a renter actually does */}
      <View
        style={[
          styles.actions,
          Shadow.float,
          { backgroundColor: c.surface, paddingBottom: insets.bottom + Space.md, borderTopColor: c.border },
        ]}>
        <Bouncy
          onPress={() => callOwner(listing.contact)}
          style={[styles.secondary, { borderColor: c.border }]}>
          <Ionicons name="call-outline" size={19} color={c.text} />
          <Text style={[Type.label, { color: c.text }]}>Call owner</Text>
        </Bouncy>

        <Bouncy
          onPress={() => openDirections(listing.lat, listing.lng)}
          style={[styles.primary, { backgroundColor: c.brand }]}>
          <Ionicons name="navigate" size={19} color={c.onBrand} />
          <Text style={[Type.label, { color: c.onBrand }]}>Walk me there</Text>
        </Bouncy>
      </View>
    </View>
  );
}

function Spec({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  const c = useTheme();

  return (
    <View style={[styles.spec, { backgroundColor: c.surfaceSunken }]}>
      <Ionicons name={icon} size={19} color={c.brandStrong} />
      <Text style={[Type.caption, { color: c.textMuted }]}>{label}</Text>
      <Text style={[Type.label, { color: c.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { height: 320, justifyContent: 'flex-end' },
  heroPhoto: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0C0A09' },
  scrimTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 140, backgroundColor: '#0C0A09' },
  back: {
    position: 'absolute',
    left: Space.lg,
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: { padding: Space.xl, gap: Space.xs },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Space.md,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    marginBottom: Space.xs,
  },
  heroPrice: { color: '#FFFFFF' },
  heroArea: { color: '#FFFFFF', opacity: 0.9 },
  body: { padding: Space.xl, gap: Space.md },
  specs: { flexDirection: 'row', gap: Space.sm },
  spec: { flex: 1, borderRadius: Radius.md, padding: Space.md, gap: 2 },
  costCard: { borderRadius: Radius.md, padding: Space.lg, gap: Space.sm },
  costRow: { flexDirection: 'row', justifyContent: 'space-between' },
  costTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: Space.sm,
    marginTop: Space.xs,
  },
  badges: { gap: Space.sm },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    padding: Space.md,
    borderRadius: Radius.md,
  },
  available: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    padding: Space.md,
    borderRadius: Radius.md,
  },
  mapCard: { height: 180, borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1 },
  map: { flex: 1 },
  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: Space.lg,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  primary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: Space.lg,
    borderRadius: Radius.md,
  },
});
