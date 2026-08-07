import { Host, Slider } from '@expo/ui';
import { Ionicons } from '@expo/vector-icons';
import {
  Camera,
  type CameraRef,
  Map,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TenantPicker } from '@/components/tenant-picker';
import type { TenantOption } from '@/components/tenant-picker.types';
import { Radius, Shadow, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import type { Listing } from '@/lib/listings';
import { useStore } from '@/lib/store';

const DHAKA: [number, number] = [90.4074, 23.7806];

type Step = 'pin' | 'details';
type TenantType = Listing['tenantType'];

const TENANT_OPTIONS: TenantOption[] = [
  { key: 'family', label: 'Family only', short: 'Family' },
  { key: 'bachelor', label: 'Bachelor only', short: 'Bachelor' },
  { key: 'any', label: 'Either', short: 'Either' },
];

export default function PostScreen() {
  const c = useTheme();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const mapStyle = useMapStyle();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { owner, addListing } = useStore();

  const camera = useRef<CameraRef>(null);
  const [step, setStep] = useState<Step>('pin');
  /** Tracks the map centre — the fixed crosshair marks where the pin lands. */
  const center = useRef<[number, number]>(DHAKA);
  const [pinned, setPinned] = useState<[number, number] | null>(null);

  const [title, setTitle] = useState('');
  const [area, setArea] = useState('');
  const [rent, setRent] = useState('');
  const [beds, setBeds] = useState('2');
  const [baths, setBaths] = useState('1');
  const [size, setSize] = useState('');
  const [tenantType, setTenantType] = useState<TenantType>('family');
  const [contact, setContact] = useState(owner?.phone ?? '');
  const [floor, setFloor] = useState('');
  const [advanceMonths, setAdvanceMonths] = useState(1);
  const [serviceCharge, setServiceCharge] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  /** Parsed rent, so the slider can show what the advance actually costs. */
  const rentNumber = Number(rent.replace(/[^\d]/g, '')) || 0;

  const onRegionDidChange = (event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    center.current = event.nativeEvent.center;
  };

  const useMyLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    camera.current?.flyTo({
      center: [position.coords.longitude, position.coords.latitude],
      zoom: 17,
    });
  };

  const confirmPin = () => {
    setPinned(center.current);
    setStep('details');
  };

  /**
   * Per-field validation with plausibility bounds, not just presence checks.
   *
   * The earlier version only checked that rent was non-zero, so a slipped
   * keystroke published a flat at ৳27/mo and the detail page rendered
   * "needed on move-in day ৳27" in perfect seriousness. Wrong data that looks
   * deliberate is worse than a blocked submit.
   */
  const validate = () => {
    const next: Record<string, string> = {};

    const rentValue = Number(rent.replace(/[^\d]/g, ''));
    const sizeValue = Number(size.replace(/[^\d]/g, ''));
    const bedsValue = Number(beds);
    const bathsValue = Number(baths);
    const digits = contact.replace(/[^\d]/g, '');

    if (title.trim().length < 4) next.title = 'Give the flat a short title.';
    if (area.trim().length < 2) next.area = 'Which area is it in?';

    if (!rentValue) next.rent = 'Enter the monthly rent.';
    else if (rentValue < 1000) next.rent = 'That looks too low — rent is in taka per month.';
    else if (rentValue > 1_000_000) next.rent = 'That looks too high. Check the amount.';

    if (size && (sizeValue < 50 || sizeValue > 20_000)) next.size = 'Size looks off.';
    if (!bedsValue || bedsValue < 1 || bedsValue > 20) next.beds = 'Check';
    if (!bathsValue || bathsValue < 1 || bathsValue > 20) next.baths = 'Check';

    if (digits.length !== 11) next.contact = 'Enter an 11-digit mobile number.';

    return next;
  };

  const publish = () => {
    if (!pinned) return;

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const rentValue = Number(rent.replace(/[^\d]/g, ''));
    const sizeValue = Number(size.replace(/[^\d]/g, ''));

    const created = addListing({
      title: title.trim(),
      area: area.trim(),
      rent: rentValue,
      beds: Number(beds) || 1,
      baths: Number(baths) || 1,
      sizeSqft: sizeValue || 0,
      tenantType,
      availableFrom: new Date().toISOString().slice(0, 10),
      contact: contact.replace(/[^\d]/g, ''),
      lng: pinned[0],
      lat: pinned[1],
      floor: floor.trim() || undefined,
      advanceMonths,
      serviceCharge: Number(serviceCharge.replace(/[^\d]/g, '')) || undefined,
    });

    if (!created) return setErrors({ form: 'Sign in as an owner first.' });

    // A landlord usually owns the whole building, so the common next action is
    // another unit at the same pin — not leaving the flow.
    Alert.alert('Listing published', 'Add another flat in this building?', [
      { text: 'View listing', onPress: () => router.replace(`/listing/${created.id}`) },
      {
        text: 'Add another flat',
        onPress: () => {
          setTitle('');
          setFloor('');
          setSize('');
          setErrors({});
          // Pin, area, rent and contact stay — they usually repeat per unit.
        },
      },
    ]);
  };

  // Owner-gated: posting without an account has nowhere to attach the listing.
  if (!owner) {
    return (
      <View style={[styles.gate, { backgroundColor: c.canvas, paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: true, title: 'Post a to-let' }} />
        <View style={[styles.gateIcon, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="lock-closed-outline" size={30} color={c.brandStrong} />
        </View>
        <Text style={[Type.title, { color: c.text }]}>Owner account needed</Text>
        <Text style={[Type.body, styles.gateText, { color: c.textMuted }]}>
          Create a free owner account to pin your building and publish a listing.
        </Text>
        <Pressable onPress={() => router.push('/auth')} style={[styles.cta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>Create owner account</Text>
        </Pressable>
      </View>
    );
  }

  if (step === 'pin') {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <Stack.Screen options={{ headerShown: false }} />

        <Map
          style={StyleSheet.absoluteFill}
          mapStyle={mapStyle}
          logo={false}
          attribution
          onRegionDidChange={onRegionDidChange}>
          <Camera ref={camera} initialViewState={{ center: DHAKA, zoom: 12 }} />
        </Map>

        {/* Fixed crosshair: the map moves under it, so the pin is always centred */}
        <View pointerEvents="none" style={styles.crosshair}>
          <View style={[styles.crosshairDot, { backgroundColor: c.brand, borderColor: '#FFFFFF' }]} />
          <View style={[styles.crosshairStem, { backgroundColor: c.brand }]} />
        </View>

        <View style={[styles.pinHeader, { top: insets.top + Space.sm }]}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.iconButton, Shadow.float, { backgroundColor: c.surface }]}>
            <Ionicons name="chevron-back" size={22} color={c.text} />
          </Pressable>
          <View style={[styles.pinHint, Shadow.float, { backgroundColor: c.surface }]}>
            <Text style={[Type.label, { color: c.text }]}>Move the map to your building</Text>
            <Text style={[Type.caption, { color: c.textMuted }]}>
              Place the pin on the gate, not the road
            </Text>
          </View>
        </View>

        <View style={[styles.pinFooter, { paddingBottom: insets.bottom + Space.xl }]}>
          <Pressable
            onPress={useMyLocation}
            style={[styles.iconButton, Shadow.float, { backgroundColor: c.surface }]}>
            <Ionicons name="locate" size={20} color={c.brandStrong} />
          </Pressable>
          <Pressable onPress={confirmPin} style={[styles.cta, styles.ctaGrow, { backgroundColor: c.brand }]}>
            <Text style={[Type.label, { color: c.onBrand }]}>Confirm location</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: true, title: 'Flat details' }} />

      <ScrollView
        contentContainerStyle={{ padding: Space.xl, gap: Space.lg, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.pinned, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="location" size={18} color={c.brandStrong} />
          <Text style={[Type.caption, { color: c.brandStrong, flex: 1 }]}>
            Pinned at {pinned?.[1].toFixed(5)}, {pinned?.[0].toFixed(5)}
          </Text>
          <Pressable onPress={() => setStep('pin')} hitSlop={8}>
            <Text style={[Type.caption, { color: c.brandStrong, textDecorationLine: 'underline' }]}>
              Change
            </Text>
          </Pressable>
        </View>

        <Field error={errors.title} label="Title" value={title} onChange={setTitle} placeholder="3 bed flat, lift + generator" />
        <Field error={errors.area} label="Area" value={area} onChange={setArea} placeholder="Dhanmondi 27" />
        <Field error={errors.rent} label="Monthly rent (৳)" value={rent} onChange={setRent} placeholder="25000" numeric />

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <Field error={errors.beds} label="Bedrooms" value={beds} onChange={setBeds} placeholder="2" numeric />
          </View>
          <View style={styles.rowItem}>
            <Field error={errors.baths} label="Bathrooms" value={baths} onChange={setBaths} placeholder="1" numeric />
          </View>
          <View style={styles.rowItem}>
            <Field error={errors.size} label="Size (sqft)" value={size} onChange={setSize} placeholder="900" numeric />
          </View>
        </View>

        {/* Native Picker: a real SwiftUI menu on iOS, Jetpack Compose on
            Android. A three-way exclusive choice is exactly what the platform
            control is for, and it reads as native rather than as web chips. */}
        <View style={{ gap: Space.sm }}>
          <Text style={[Type.caption, { color: c.textMuted }]}>Who can rent it</Text>
          <TenantPicker
            value={tenantType}
            onChange={setTenantType}
            options={TENANT_OPTIONS}
            scheme={scheme}
          />
        </View>

        {/* Advance is the number tenants filter on hardest, and it is bounded
            0-6 in practice — a slider communicates that range far better than a
            free-text field, and makes 1 month the easy choice. */}
        <View style={{ gap: Space.sm }}>
          <View style={styles.advanceHeader}>
            <Text style={[Type.caption, { color: c.textMuted }]}>Advance</Text>
            <Text style={[Type.label, { color: c.text }]}>
              {advanceMonths} month{advanceMonths === 1 ? '' : 's'}
              {rentNumber ? ` · ৳${(advanceMonths * rentNumber).toLocaleString('en-US')}` : ''}
            </Text>
          </View>
          <Host style={styles.sliderHost}>
            <Slider
              value={advanceMonths}
              onValueChange={(value) => setAdvanceMonths(Math.round(value))}
              min={0}
              max={6}
              step={1}
            />
          </Host>
        </View>

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <Field label="Floor" value={floor} onChange={setFloor} placeholder="3rd" />
          </View>
          <View style={styles.rowItem}>
            <Field
              label="Service charge"
              value={serviceCharge}
              onChange={setServiceCharge}
              placeholder="2000"
              numeric
            />
          </View>
        </View>

        {advanceMonths > 1 ? (
          <View style={[styles.advanceNote, { backgroundColor: c.surfaceSunken }]}>
            <Ionicons name="information-circle-outline" size={17} color={c.textMuted} />
            <Text style={[Type.caption, { color: c.textMuted, flex: 1 }]}>
              The Premises Rent Control Act caps advance at one month. Asking for more is common,
              but tenants filter for low advance — listings at 1 month get far more calls.
            </Text>
          </View>
        ) : null}

        <Field error={errors.contact} label="Contact number" value={contact} onChange={setContact} placeholder="01XXXXXXXXX" numeric />

        {Object.keys(errors).length > 0 ? (
          <View style={[styles.error, { backgroundColor: c.surfaceSunken }]}>
            <Ionicons name="alert-circle-outline" size={18} color={c.danger} />
            <Text style={[Type.caption, { color: c.danger, flex: 1 }]}>
              {errors.form ?? 'Check the highlighted fields above.'}
            </Text>
          </View>
        ) : null}

        <Pressable onPress={publish} style={[styles.cta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>Publish listing</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  numeric,
  error,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  numeric?: boolean;
  /** Shown under the field and reddens its border. */
  error?: string;
}) {
  const c = useTheme();

  return (
    <View style={{ gap: Space.xs }}>
      <Text style={[Type.caption, { color: c.textMuted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.textMuted}
        keyboardType={numeric ? 'numeric' : 'default'}
        style={[
          Type.body,
          styles.input,
          { color: c.text, backgroundColor: c.surface, borderColor: error ? c.danger : c.border },
        ]}
      />
      {error ? <Text style={[Type.caption, { color: c.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gate: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.sm, padding: Space.xl },
  gateIcon: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.sm,
  },
  gateText: { textAlign: 'center' },
  crosshair: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crosshairDot: { width: 22, height: 22, borderRadius: Radius.pill, borderWidth: 3 },
  crosshairStem: { width: 3, height: 18, marginTop: -2 },
  pinHeader: { position: 'absolute', left: Space.lg, right: Space.lg, flexDirection: 'row', gap: Space.sm },
  pinHint: { flex: 1, paddingHorizontal: Space.lg, paddingVertical: Space.sm, borderRadius: Radius.md },
  pinFooter: {
    position: 'absolute',
    left: Space.lg,
    right: Space.lg,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinned: { flexDirection: 'row', alignItems: 'center', gap: Space.sm, padding: Space.md, borderRadius: Radius.md },
  row: { flexDirection: 'row', gap: Space.sm },
  rowItem: { flex: 1 },
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Space.lg, paddingVertical: Space.md },
  chips: { flexDirection: 'row', gap: Space.sm, flexWrap: 'wrap' },
  chip: { paddingHorizontal: Space.lg, paddingVertical: Space.sm, borderRadius: Radius.pill, borderWidth: 1 },
  error: { flexDirection: 'row', alignItems: 'center', gap: Space.sm, padding: Space.md, borderRadius: Radius.md },
  advanceNote: { flexDirection: 'row', gap: Space.sm, padding: Space.md, borderRadius: Radius.md },
  advanceHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  /** Native controls need an explicit box; matchContents collapses them. */
  pickerHost: { width: '100%', height: 56 },
  sliderHost: { width: '100%', height: 44 },
  cta: { paddingVertical: Space.lg, borderRadius: Radius.md, alignItems: 'center' },
  ctaGrow: { flex: 1 },
});
