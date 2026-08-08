import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert as RNAlert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { ALERT_RADIUS_OPTIONS } from '@/lib/alerts';
import { formatDistance, type Listing } from '@/lib/listings';
import { ensureNotificationPermission, setupAndroidChannel } from '@/lib/notify';
import { useStore } from '@/lib/store';

const TENANT_OPTIONS: { key: Listing['tenantType']; label: string }[] = [
  { key: 'any', label: 'Any' },
  { key: 'family', label: 'Family' },
  { key: 'bachelor', label: 'Bachelor' },
];

/**
 * Creates a standing search for the area the tenant was just looking at.
 * Coordinates arrive from the map's current centre, so "alert me about here"
 * needs no address typing — the thing Dhaka addresses are worst at.
 */
export default function CreateAlertScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { account, addAlert } = useStore();

  const params = useLocalSearchParams<{ lat: string; lng: string }>();
  const lat = Number(params.lat);
  const lng = Number(params.lng);

  const [label, setLabel] = useState('');
  const [radiusM, setRadiusM] = useState<number>(1000);
  const [maxRent, setMaxRent] = useState('');
  const [minBeds, setMinBeds] = useState('');
  const [tenantType, setTenantType] = useState<Listing['tenantType']>('any');

  const save = async () => {
    if (label.trim().length < 2) {
      RNAlert.alert('Name this area', 'e.g. "Near office", "Mohakhali"');
      return;
    }

    const granted = await ensureNotificationPermission();
    await setupAndroidChannel();

    addAlert({
      label: label.trim(),
      lat,
      lng,
      radiusM,
      maxRent: Number(maxRent.replace(/[^\d]/g, '')) || undefined,
      minBeds: Number(minBeds) || undefined,
      tenantType,
    });

    if (!granted) {
      RNAlert.alert(
        'Alert saved',
        'Notifications are off, so it will only show inside the app. Turn them on in Settings to be told the moment a flat appears.'
      );
    }

    router.back();
  };

  /*
   * An alert is a promise to come back to someone days later, so it needs a
   * person to come back to. Tied to the handset it dies with a reinstall, and
   * it could never become a push notification from a server.
   */
  if (!account) {
    return (
      <View style={[styles.gate, { backgroundColor: c.canvas, paddingTop: insets.top + Space.xxl }]}>
        <Stack.Screen options={{ title: 'Alert me about this area' }} />
        <View style={[styles.gateIcon, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="notifications-outline" size={30} color={c.brandStrong} />
        </View>
        <Text style={[Type.title, { color: c.text }]}>Account needed</Text>
        <Text style={[Type.body, styles.note, { color: c.textMuted }]}>
          Alerts wait for a flat that may not exist yet, sometimes for weeks. Create a free account
          so we can reach you when one appears — it also keeps your saved flats.
        </Text>
        <Bouncy
          // push, not replace: replacing this screen threw away the
          // coordinates the map had already handed it, so signing in landed
          // back on the map and the area had to be found all over again.
          onPress={() => router.push('/auth')}
          style={[styles.cta, styles.gateCta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>Create account</Text>
        </Bouncy>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: 'Alert me about this area' }} />

      <ScrollView
        contentContainerStyle={{ padding: Space.xl, gap: Space.lg, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.pinned, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="notifications-outline" size={18} color={c.brandStrong} />
          <Text style={[Type.caption, { color: c.brandStrong, flex: 1 }]}>
            Watching {lat.toFixed(4)}, {lng.toFixed(4)} — the centre of your map
          </Text>
        </View>

        <View style={{ gap: Space.xs }}>
          <Text style={[Type.caption, { color: c.textMuted }]}>Name this area</Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="Near office"
            placeholderTextColor={c.textMuted}
            style={[Type.body, styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
          />
        </View>

        <View style={{ gap: Space.sm }}>
          <Text style={[Type.caption, { color: c.textMuted }]}>Alert me within</Text>
          <View style={styles.chips}>
            {ALERT_RADIUS_OPTIONS.map((option) => {
              const active = option === radiusM;
              return (
                <Bouncy
                  key={option}
                  onPress={() => setRadiusM(option)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? c.brand : c.surface, borderColor: active ? c.brand : c.border },
                  ]}>
                  <Text style={[Type.caption, { color: active ? c.onBrand : c.text }]}>
                    {formatDistance(option)}
                  </Text>
                </Bouncy>
              );
            })}
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <Text style={[Type.caption, { color: c.textMuted, marginBottom: Space.xs }]}>
              Max rent (৳)
            </Text>
            <TextInput
              value={maxRent}
              onChangeText={setMaxRent}
              placeholder="25000"
              placeholderTextColor={c.textMuted}
              keyboardType="numeric"
              style={[Type.body, styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
            />
          </View>
          <View style={styles.rowItem}>
            <Text style={[Type.caption, { color: c.textMuted, marginBottom: Space.xs }]}>
              Min bedrooms
            </Text>
            <TextInput
              value={minBeds}
              onChangeText={setMinBeds}
              placeholder="2"
              placeholderTextColor={c.textMuted}
              keyboardType="numeric"
              style={[Type.body, styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
            />
          </View>
        </View>

        <View style={{ gap: Space.sm }}>
          <Text style={[Type.caption, { color: c.textMuted }]}>Renting as</Text>
          <View style={styles.chips}>
            {TENANT_OPTIONS.map((option) => {
              const active = option.key === tenantType;
              return (
                <Bouncy
                  key={option.key}
                  onPress={() => setTenantType(option.key)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? c.brand : c.surface, borderColor: active ? c.brand : c.border },
                  ]}>
                  <Text style={[Type.caption, { color: active ? c.onBrand : c.text }]}>
                    {option.label}
                  </Text>
                </Bouncy>
              );
            })}
          </View>
        </View>

        <Bouncy onPress={save} haptic="success" style={[styles.cta, { backgroundColor: c.brand }]}>
          <Ionicons name="notifications" size={19} color={c.onBrand} />
          <Text style={[Type.label, { color: c.onBrand }]}>Turn on alert</Text>
        </Bouncy>

        <Text style={[Type.caption, styles.note, { color: c.textMuted }]}>
          You will be notified the moment an owner posts a matching flat in this area.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  pinned: { flexDirection: 'row', alignItems: 'center', gap: Space.sm, padding: Space.md, borderRadius: Radius.md },
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Space.lg, paddingVertical: Space.md },
  chips: { flexDirection: 'row', gap: Space.sm, flexWrap: 'wrap' },
  chip: { paddingHorizontal: Space.lg, paddingVertical: Space.sm, borderRadius: Radius.pill, borderWidth: 1 },
  row: { flexDirection: 'row', gap: Space.sm },
  rowItem: { flex: 1 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: Space.lg,
    borderRadius: Radius.md,
  },
  note: { textAlign: 'center', lineHeight: 18 },

  gate: { flex: 1, alignItems: 'center', gap: Space.md, paddingHorizontal: Space.xl },
  gateIcon: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateCta: { alignSelf: 'stretch', marginTop: Space.sm },
});
