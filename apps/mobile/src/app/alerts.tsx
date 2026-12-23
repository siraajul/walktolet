import { Camera, type CameraRef, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert as RNAlert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountGate } from '@/components/account-gate';
import { BudgetSlider } from '@/components/budget-slider';
import { Button, Field, IconButton, Notice, Segmented } from '@/components/ui/kit';
import { Radius, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import { type Alert, ALERT_RADIUS_OPTIONS, alertArea, matchesAlert } from '@/lib/alerts';
import { nearestAreas } from '@/lib/areas';
import { formatBudget } from '@/lib/filters';
import { formatDistance, type Listing } from '@/lib/listings';
import { ensureNotificationPermission, setupAndroidChannel } from '@/lib/notify';
import { placeName } from '@/lib/places';
import { useStore } from '@/lib/store';
import { plural, t } from '@/lib/i18n';

const MAP_HEIGHT = 290;
const DHAKA = { lat: 23.7806, lng: 90.4074 };

/** Zoom at which a circle of this radius fills most of the map's height. */
function zoomFor(radiusM: number, lat: number, viewport: number): number {
  const metresPerPoint = (radiusM * 2) / (viewport * 0.72);
  return Math.log2((78_271.5 * Math.cos((lat * Math.PI) / 180)) / metresPerPoint);
}

/**
 * A standing search over the place the renter was just looking at.
 *
 * The coordinates come from the map, so nothing about the area needs typing —
 * the thing Dhaka addresses are worst at. Everything else starts from the
 * filters already in use, which leaves most people one tap from done.
 */
export default function CreateAlertScreen() {
  const c = useTheme();
  const mapStyle = useMapStyle();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const { account, addAlert, availableListings, error, filters } = useStore();

  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const lat = Number(params.lat) || DHAKA.lat;
  const lng = Number(params.lng) || DHAKA.lng;

  const [label, setLabel] = useState(() => placeName(nearestAreas(lat, lng, 1)[0]?.name ?? ''));
  const [labelError, setLabelError] = useState<string>();
  const [radiusM, setRadiusM] = useState<number>(1000);
  const [maxRent, setMaxRent] = useState(filters.maxRent);
  const [minBeds, setMinBeds] = useState(filters.minBeds);
  const [tenantType, setTenantType] = useState<Listing['tenantType']>(filters.tenantType);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  // The controls cover the lower part of the map, so the circle is centred in
  // what is left above them.
  const visible = MAP_HEIGHT - insets.top - Radius.xl;
  const zoom = zoomFor(radiusM, lat, Math.min(visible, width));
  const camera = useRef<CameraRef>(null);
  useEffect(() => {
    camera.current?.easeTo({ center: [lng, lat], zoom, duration: reduced ? 0 : 450 });
  }, [lat, lng, zoom, reduced]);

  if (!account) {
    return (
      <AccountGate
        sign={t('Watch this spot')}
        title={t('Hear about it first')}
        body={t('An alert can wait weeks for the right flat. An account keeps it, along with the flats you save.')}
      />
    );
  }

  const watch: Omit<Alert, 'id' | 'createdAt'> = {
    label: label.trim(),
    lat,
    lng,
    radiusM,
    maxRent: maxRent ?? undefined,
    minBeds: minBeds || undefined,
    tenantType,
  };
  const inArea = availableListings.filter((listing) =>
    matchesAlert({ ...watch, maxRent: undefined, id: '', createdAt: '' }, listing)
  );
  const matches = inArea.filter((listing) => maxRent === null || listing.rent <= maxRent).length;

  const save = async () => {
    if (watch.label.length < 2) return setLabelError(t('Give it a name, like “Near office”.'));
    setSaving(true);
    setFailed(false);

    const created = await addAlert(watch);
    if (!created) {
      setSaving(false);
      return setFailed(true);
    }

    // Asked only once there is an alert to deliver. The channel comes first:
    // Android 13 shows no prompt until one exists.
    await setupAndroidChannel();
    const allowed = await ensureNotificationPermission().catch(() => false);
    setSaving(false);

    if (!allowed) {
      RNAlert.alert(
        t('Alert saved'),
        t('Notifications are off, so matches will only show on your You tab.'),
        [
          { text: t('OK'), style: 'cancel' },
          { text: t('Open settings'), onPress: () => void Linking.openSettings() },
        ]
      );
    }
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={{ paddingBottom: Space.xl }}>
        <View
          style={{ height: MAP_HEIGHT }}
          pointerEvents="none"
          accessible
          accessibilityLabel={t('Map showing {distance} around {place}', {
            distance: formatDistance(radiusM),
            place: watch.label || t('this spot'),
          })}>
          <Map style={{ flex: 1 }} mapStyle={mapStyle} logo={false} attribution={false}>
            <Camera
              ref={camera}
              initialViewState={{
                center: [lng, lat],
                zoom,
                padding: { top: insets.top, bottom: Radius.xl, left: 0, right: 0 },
              }}
            />
            <GeoJSONSource id="watch" data={alertArea(lat, lng, radiusM)}>
              <Layer id="watch-fill" type="fill" source="watch" paint={{ 'fill-color': c.brand, 'fill-opacity': 0.28 }} />
              <Layer id="watch-line" type="line" source="watch" paint={{ 'line-color': c.text, 'line-width': 2 }} />
            </GeoJSONSource>
            <GeoJSONSource
              id="watch-matches"
              data={{
                type: 'FeatureCollection',
                features: inArea
                  .filter((listing) => maxRent === null || listing.rent <= maxRent)
                  .map((listing) => ({
                    type: 'Feature',
                    properties: {},
                    geometry: { type: 'Point', coordinates: [listing.lng, listing.lat] },
                  })),
              }}>
              <Layer
                id="watch-dots"
                type="circle"
                source="watch-matches"
                paint={{
                  'circle-radius': 6,
                  'circle-color': c.board,
                  'circle-stroke-width': 2,
                  'circle-stroke-color': c.surface,
                }}
              />
            </GeoJSONSource>
          </Map>
        </View>

        <View style={[styles.sheet, { backgroundColor: c.canvas }]}>
          <View style={{ gap: 4 }}>
            <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
              {t('Watch this spot')}
            </Text>
            <Text style={[Type.body, { color: c.textMuted }]}>
              {matches
                ? plural(
                    matches,
                    '{n} flat matches right now. New ones will find you.',
                    '{n} flats match right now. New ones will find you.'
                  )
                : t('Nothing matches yet, which is what this is for.')}
            </Text>
          </View>

          <Segmented
            value={radiusM}
            onChange={setRadiusM}
            options={ALERT_RADIUS_OPTIONS.map((option) => ({ key: option, label: formatDistance(option) }))}
          />

          <Field
            label={t('Name')}
            value={label}
            onChangeText={(value) => {
              setLabel(value);
              setLabelError(undefined);
            }}
            error={labelError}
            placeholder={t('Near office')}
            maxLength={40}
          />

          <View>
            <View style={styles.between}>
              <Text style={[Type.title, { color: c.text }]}>{t('Highest rent')}</Text>
              <Text style={[Type.price, { color: c.text }]}>{formatBudget(maxRent)}</Text>
            </View>
            <BudgetSlider value={maxRent} onChange={setMaxRent} listings={inArea} />
          </View>

          <View style={{ gap: Space.md }}>
            <Text style={[Type.title, { color: c.text }]}>{t('Who’s moving in')}</Text>
            <Segmented
              value={tenantType}
              onChange={setTenantType}
              options={[
                { key: 'any', label: t('Anyone') },
                { key: 'family', label: t('Family') },
                { key: 'bachelor', label: t('Bachelor') },
              ]}
            />
          </View>

          <View style={{ gap: Space.md }}>
            <Text style={[Type.title, { color: c.text }]}>{t('Bedrooms')}</Text>
            <Segmented
              value={minBeds}
              onChange={setMinBeds}
              options={[
                { key: 0, label: t('Any') },
                { key: 1, label: t('{n}+', { n: 1 }) },
                { key: 2, label: t('{n}+', { n: 2 }) },
                { key: 3, label: t('{n}+', { n: 3 }) },
                { key: 4, label: t('{n}+', { n: 4 }) },
              ]}
            />
          </View>
        </View>
      </ScrollView>

      <View style={[styles.back, { top: insets.top + Space.sm }]}>
        <IconButton icon="arrow-back" label={t('Back')} onPress={() => router.back()} />
      </View>

      <View style={[styles.footer, { borderTopColor: c.border, paddingBottom: insets.bottom + Space.md }]}>
        {failed ? (
          <Notice icon="alert-circle" tone="danger">
            {t('Alert not saved.')} {error ?? t('Check your connection and try again.')}
          </Notice>
        ) : null}
        <Button label={t('Turn on the alert')} icon="notifications" loading={saving} onPress={() => void save()} />
        {/* Nothing sends push yet; matching runs when the app opens. Saying
            "the moment it's posted" would be a promise nobody is keeping. */}
        <Text style={[Type.caption, styles.center, { color: c.textMuted }]}>
          {t('New matches are checked each time you open WalkToLet.')}
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sheet: {
    marginTop: -Radius.xl,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Space.xl,
    gap: Space.xl,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  back: { position: 'absolute', left: Space.lg },
  footer: { paddingHorizontal: Space.xl, paddingTop: Space.md, gap: Space.sm, borderTopWidth: 1 },
  center: { textAlign: 'center' },
});
