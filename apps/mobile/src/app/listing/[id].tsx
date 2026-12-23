import { Ionicons } from '@expo/vector-icons';
import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, Share, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Bouncy } from '@/components/bouncy';
import { BuildingReports } from '@/components/building-reports';
import { CountUp } from '@/components/count-up';
import { FairRent } from '@/components/fair-rent';
import { HangingSign } from '@/components/hanging-sign';
import { TenantTag } from '@/components/listing-card';
import { ListingPhoto } from '@/components/listing-photo';
import { PricePin } from '@/components/price-pin';
import { SaveButton } from '@/components/save-button';
import { Button, IconButton, type IconName, Notice } from '@/components/ui/kit';
import { Radius, Shadow, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import { useCommunity } from '@/lib/community';
import { callOwner, openDirections, openTravelTime } from '@/lib/directions';
import { digits, plural, shortDate, t, taka } from '@/lib/i18n';
import {
  formatRentFull,
  freshnessLabel,
  isDirectFromOwner,
  isStale,
  type Listing,
  moveInCost,
} from '@/lib/listings';
import { awayFrom, placeName } from '@/lib/places';
import { reportedGone } from '@/lib/still-free';
import { useStore } from '@/lib/store';

const HERO = 320;
const BAR = 52;

/** `2026-09-01` -> `1 Sep`, or "now" once the date has passed. */
function availability(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return t('Ask the owner');
  const when = new Date(year, month - 1, day);
  if (when.getTime() <= Date.now()) return t('Now');
  return shortDate(when);
}

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { listings, availableListings, ready, error, refresh, account } = useStore();
  const { anchor, gone, setGone } = useCommunity();
  const listing = listings.find((candidate) => candidate.id === id);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  // The photo stretches on overscroll and drifts behind the page on scroll.
  const hero = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(scrollY.get(), [-HERO, 0, HERO], [-HERO / 2, 0, HERO * 0.4]) },
      { scale: interpolate(scrollY.get(), [-HERO, 0], [2, 1], Extrapolation.CLAMP) },
    ],
  }));
  const barAt = HERO - insets.top - BAR - 24;
  const bar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [barAt - 40, barAt], [0, 1], Extrapolation.CLAMP),
  }));

  if (!listing) {
    return (
      <View style={[styles.gone, { backgroundColor: c.canvas }]}>
        {!ready ? (
          <ActivityIndicator color={c.text} accessibilityLabel={t('Loading')} />
        ) : error ? (
          // Not loaded is not the same as removed.
          <>
            <Text style={[Type.title, { color: c.text, textAlign: 'center' }]}>
              {t('Could not reach the server.')}
            </Text>
            <Button label={t('Try again')} onPress={() => void refresh()} />
            <Button label={t('Back to the map')} variant="plain" onPress={() => router.navigate('/(tabs)')} />
          </>
        ) : (
          <>
            <HangingSign width={210} tone="surface">
              <Text style={[Type.title, { color: c.text }]}>{t('Taken down')}</Text>
            </HangingSign>
            <Text style={[Type.body, { color: c.textMuted, textAlign: 'center' }]}>
              {t('The owner has removed this flat, or it’s been rented.')}
            </Text>
            <Button label={t('Back to the map')} onPress={() => router.navigate('/(tabs)')} />
          </>
        )}
      </View>
    );
  }

  const stale = isStale(listing);
  const wasGone = reportedGone(listing, gone);
  const mine = Boolean(account) && listing.ownerId === account?.id;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <Animated.View style={[styles.hero, hero]}>
          <ListingPhoto listing={listing} style={styles.photo} size="full" />
          {/* Keeps the clock legible whatever the photo is. */}
          <Svg style={styles.scrim} width="100%" height={insets.top + 34}>
            <Defs>
              <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.canvas} stopOpacity={0.75} />
                <Stop offset="1" stopColor={c.canvas} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#scrim)" />
          </Svg>
        </Animated.View>

        <View style={[styles.sheet, { backgroundColor: c.canvas }]}>
          <View style={{ gap: Space.xs }}>
            <Text style={[Type.hero, { color: c.text }]} adjustsFontSizeToFit numberOfLines={1}>
              {taka(listing.rent)}
              <Text style={[Type.body, { color: c.textMuted, letterSpacing: 0 }]}> {t('a month')}</Text>
            </Text>
            <Text style={[Type.title, { color: c.text }]}>{listing.title}</Text>
            <Text style={[Type.body, { color: c.textMuted }]}>
              {placeName(listing.area)}
              {listing.floor ? `, ${t('{floor} floor', { floor: listing.floor })}` : ''}
            </Text>
            {anchor ? (
              <Bouncy
                onPress={() => void openTravelTime(listing, anchor)}
                hitSlop={8}
                accessibilityLabel={`${awayFrom(listing, anchor)}. ${t('Check travel time')}`}
                style={styles.away}>
                <Ionicons name="flag" size={15} color={c.text} />
                <Text style={[Type.caption, { color: c.text, flexShrink: 1 }]}>
                  {awayFrom(listing, anchor)}
                </Text>
                <Text style={[Type.micro, { color: c.text, textDecorationLine: 'underline' }]}>
                  {t('Check travel time')}
                </Text>
              </Bouncy>
            ) : null}
          </View>

          <View style={styles.tags}>
            <TenantTag type={listing.tenantType} />
            {isDirectFromOwner(listing) ? (
              <View style={[styles.owner, { backgroundColor: c.goodSoft }]}>
                <Text style={[Type.micro, { color: c.good }]}>{t('Direct from owner')}</Text>
              </View>
            ) : null}
          </View>

          <View style={[styles.specs, { borderColor: c.border }]}>
            <Spec icon="bed" value={digits(listing.beds)} label={listing.beds === 1 ? t('bed') : t('beds')} />
            <Spec icon="water" value={digits(listing.baths)} label={listing.baths === 1 ? t('bath') : t('baths')} />
            {listing.sizeSqft ? (
              <Spec icon="resize" value={digits(listing.sizeSqft.toLocaleString('en-US'))} label={t('sqft')} />
            ) : null}
            <Spec icon="calendar" value={availability(listing.availableFrom)} label={t('free from')} />
          </View>

          <Notice icon={stale ? 'alert-circle' : 'time'} tone={stale ? 'danger' : 'neutral'}>
            {freshnessLabel(listing)}
            {stale ? `. ${t('Call before you travel.')}` : ''}
          </Notice>

          {/* Off this renter's map only. One caller can be wrong, or a rival. */}
          {mine || listing.status === 'rented' ? null : wasGone ? (
            <Notice
              icon="eye-off"
              action={
                <Bouncy onPress={() => setGone(listing.id, false)} hitSlop={12}>
                  <Text style={[Type.label, { color: c.text, textDecorationLine: 'underline' }]}>{t('Undo')}</Text>
                </Bouncy>
              }>
              {t('You said this is gone, so it’s off your map. It comes back if the owner confirms it.')}
            </Notice>
          ) : (
            <Button
              label={t('Called, and it’s gone?')}
              variant="plain"
              onPress={() => setGone(listing.id, true)}
              style={{ marginTop: -Space.md }}
            />
          )}

          <FairRent listing={listing} listings={availableListings} />

          <Receipt listing={listing} />

          <BuildingReports lat={listing.lat} lng={listing.lng} />

          <View style={{ gap: Space.md }}>
            <Text style={[Type.title, { color: c.text }]}>{t('Where the sign hangs')}</Text>
            <LocationMap listing={listing} />
          </View>
        </View>
      </Animated.ScrollView>

      {/* A plain bar fades in once the photo is gone, so the buttons never
          float over text. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bar,
          { height: insets.top + BAR, paddingTop: insets.top, backgroundColor: c.canvas, borderBottomColor: c.border },
          bar,
        ]}>
        <Text style={[Type.label, { color: c.text }]} numberOfLines={1}>
          {formatRentFull(listing.rent)}, {placeName(listing.area)}
        </Text>
      </Animated.View>
      <View style={[styles.nav, { top: insets.top + 2 }]} pointerEvents="box-none">
        <IconButton icon="arrow-back" label={t('Back')} onPress={() => router.back()} />
        <View style={{ flex: 1 }} />
        <IconButton
          icon="share-outline"
          label={t('Share')}
          onPress={() =>
            void Share.share({
              message: `${listing.title}, ${listing.area}. ${formatRentFull(listing.rent)}\nhttps://www.google.com/maps/search/?api=1&query=${listing.lat},${listing.lng}`,
            }).catch(() => {})
          }
        />
        <SaveButton listingId={listing.id} size={26} />
      </View>

      <View
        style={[
          styles.actions,
          Shadow.float,
          { backgroundColor: c.surface, paddingBottom: insets.bottom + Space.md },
        ]}>
        <Button
          label={t('Walk there')}
          icon="walk"
          variant="quiet"
          onPress={() => openDirections(listing.lat, listing.lng)}
          style={styles.action}
        />
        <Button
          label={t('Call owner')}
          icon="call"
          onPress={() => callOwner(listing.contact)}
          style={styles.action}
        />
      </View>
    </View>
  );
}

function Spec({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  const c = useTheme();
  return (
    <View style={styles.spec} accessible accessibilityLabel={`${value} ${label}`}>
      <Ionicons name={icon} size={20} color={c.text} />
      <Text style={[Type.label, { color: c.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[Type.caption, { color: c.textMuted }]}>{label}</Text>
    </View>
  );
}

/**
 * What it costs to walk in the door, laid out like the receipt you'd get.
 * It is the number that decides whether someone can take the flat at all, and
 * the one classifieds never print.
 */
function Receipt({ listing }: { listing: Listing }) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const months = listing.advanceMonths ?? 0;
  const teeth = Math.floor((width - Space.xl * 2) / 14);

  return (
    <View>
      <View style={[styles.receipt, { backgroundColor: c.surface }]}>
        <Text style={[Type.title, { color: c.text }]}>{t('To move in, you’ll need')}</Text>
        <Line label={t('First month’s rent')} amount={listing.rent} />
        <Line label={plural(months, 'Advance, {n} month', 'Advance, {n} months')} amount={months * listing.rent} />
        {listing.serviceCharge ? <Line label={t('Service charge')} amount={listing.serviceCharge} /> : null}
        {/* iOS only dashes a border that runs all the way round, so this is a
            dashed box clipped to its top edge. */}
        <View style={styles.dashClip}>
          <View style={[styles.dash, { borderColor: c.border }]} />
        </View>
        <View style={styles.total}>
          <Text style={[Type.label, { color: c.text }]}>{t('Total')}</Text>
          <CountUp
            value={moveInCost(listing)}
            prefix="৳"
            delay={350}
            style={{ ...Type.display, lineHeight: undefined, color: c.text, textAlign: 'right' }}
          />
        </View>
      </View>
      <View style={styles.teeth} accessible={false}>
        {Array.from({ length: teeth }, (_, index) => (
          <View key={index} style={[styles.tooth, { borderTopColor: c.surface }]} />
        ))}
      </View>
    </View>
  );
}

function Line({ label, amount }: { label: string; amount: number }) {
  const c = useTheme();
  return (
    <View style={styles.line}>
      <Text style={[Type.body, { color: c.textMuted }]}>{label}</Text>
      <Text style={[Type.body, { color: c.text }]}>{taka(amount)}</Text>
    </View>
  );
}

function LocationMap({ listing }: { listing: Listing }) {
  const c = useTheme();
  const mapStyle = useMapStyle();
  return (
    <View style={[styles.map, { borderColor: c.border }]}>
      <Map
        style={{ flex: 1 }}
        mapStyle={mapStyle}
        logo={false}
        dragPan={false}
        touchZoom={false}
        doubleTapZoom={false}>
        <Camera initialViewState={{ center: [listing.lng, listing.lat], zoom: 15.5 }} />
        <Marker id="listing" lngLat={[listing.lng, listing.lat]} anchor="bottom">
          <PricePin listing={listing} selected colors={c} />
        </Marker>
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  gone: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.xl, padding: Space.xl },
  hero: { height: HERO },
  photo: { width: '100%', height: '100%' },
  scrim: { position: 'absolute', top: 0, left: 0 },
  sheet: {
    marginTop: -26,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Space.xl,
    paddingTop: Space.xl,
    gap: Space.xl,
  },
  away: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  tags: { flexDirection: 'row', gap: Space.sm, marginTop: -Space.md },
  owner: { paddingHorizontal: Space.sm, paddingVertical: 3, borderRadius: 6 },
  specs: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: Space.lg },
  spec: { flex: 1, alignItems: 'center', gap: 2 },
  receipt: {
    padding: Space.xl,
    paddingBottom: Space.lg,
    gap: Space.md,
    borderTopLeftRadius: Radius.md,
    borderTopRightRadius: Radius.md,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: Space.md },
  dashClip: { height: 1.5, overflow: 'hidden' },
  dash: { height: 6, borderWidth: 1.5, borderStyle: 'dashed' },
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teeth: { flexDirection: 'row', justifyContent: 'space-between', overflow: 'hidden' },
  tooth: {
    width: 0,
    height: 0,
    flex: 1,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  map: { height: 210, borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1 },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    // Clear of the back button on one side and the two on the other.
    paddingLeft: 78,
    paddingRight: 126,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  nav: {
    position: 'absolute',
    left: Space.lg,
    right: Space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
  action: { flex: 1, paddingHorizontal: Space.md },
});
