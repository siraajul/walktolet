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
import { useEffect, useRef, useState } from 'react';
import Animated, { FadeInUp } from 'react-native-reanimated';
import {
  Alert,
  KeyboardAvoidingView,
  type NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { Celebration } from '@/components/celebration';
import { TenantPicker } from '@/components/tenant-picker';
import type { TenantOption } from '@/components/tenant-picker.types';
import { Radius, Shadow, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import type { Listing } from '@/lib/listings';
import { addPhotoToListing } from '@/lib/photos';
import { useStore } from '@/lib/store';
import { digitsOf, validateListing } from '@/lib/validate-listing';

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
  const { account, addListing, error, updateProfile, refresh } = useStore();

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
  const [contact, setContact] = useState(account?.phone ?? '');
  const contactTouched = useRef(false);
  const [floor, setFloor] = useState('');
  const [advanceMonths, setAdvanceMonths] = useState(1);
  const [serviceCharge, setServiceCharge] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [publishing, setPublishing] = useState(false);
  /** Set to the new listing id once it is live, which shows the celebration. */
  const [published, setPublished] = useState<string | null>(null);
  /** True once the celebration has played and the next step can appear. */
  const [choosing, setChoosing] = useState(false);

  /**
   * The number arrives late on the path that matters most: signed out, the
   * initial state was captured as empty, and signing in from the gate below
   * never updated it. Only fill a field the owner has not typed into.
   */
  useEffect(() => {
    if (!contactTouched.current && account?.phone) setContact(account.phone);
  }, [account?.phone]);

  /** Parsed rent, so the slider can show what the advance actually costs. */
  const rentNumber = Number(digitsOf(rent)) || 0;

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

  const publish = async () => {
    if (!pinned || publishing) return;

    const found = validateListing({ title, area, rent, beds, baths, size, contact });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPublishing(true);
    const created = await addListing({
      title: title.trim(),
      area: area.trim(),
      rent: Number(digitsOf(rent)),
      beds: Number(beds) || 1,
      baths: Number(baths) || 1,
      sizeSqft: Number(digitsOf(size)) || 0,
      tenantType,
      availableFrom: new Date().toISOString().slice(0, 10),
      contact: digitsOf(contact),
      lng: pinned[0],
      lat: pinned[1],
      floor: floor.trim() || undefined,
      advanceMonths,
      serviceCharge: Number(digitsOf(serviceCharge)) || undefined,
    });

    setPublishing(false);

    if (!created) {
      // addListing puts the reason on the store; repeating it here keeps the
      // failure next to the button that caused it.
      return setErrors({ form: error ?? 'Could not publish. Check your connection.' });
    }

    // Remember the number they published with, so the next flat prefills it.
    if (account && !account.phone) void updateProfile({ phone: digitsOf(contact) });

    // A landlord usually owns the whole building, so the common next action is
    // another unit at the same pin — not leaving the flow.
    // The celebration plays first, then the choices. Putting a dialog over the
    // moment would step on the only reward this flow has.
    setPublished(created.id);
  };

  if (published) {
    const reset = () => {
      setPublished(null);
      setChoosing(false);
      setTitle('');
      setFloor('');
      setSize('');
      setErrors({});
      // Pin, area, rent and contact stay — they repeat per unit.
    };

    const addPhoto = async () => {
      const result = await addPhotoToListing(published);
      if (!result.ok && result.error) Alert.alert('Photo not added', result.error);
      await refresh();
      router.replace(`/listing/${published}`);
    };

    return (
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <Stack.Screen options={{ headerShown: false }} />
        <Celebration
          title="It's live"
          subtitle="Your flat is on the map. People walking your street can see it now."
          onDone={() => setChoosing(true)}
        />

        {/*
         * The next step sits under the celebration rather than on top of it in
         * a system dialog. A dialog steals the moment it is congratulating you
         * for, and it renders three equal-weight buttons for three choices
         * that are not equal: adding a photo roughly doubles the calls a flat
         * gets, so it leads.
         */}
        {choosing ? (
          <Animated.View
            entering={FadeInUp.springify().damping(18)}
            style={[styles.published, { paddingBottom: insets.bottom + Space.xl }]}>
            <Bouncy
              onPress={addPhoto}
              haptic="medium"
              style={[styles.cta, { backgroundColor: c.brand }]}>
              <Ionicons name="camera" size={19} color={c.onBrand} />
              <Text style={[Type.label, { color: c.onBrand }]}>Add a photo</Text>
            </Bouncy>
            <Text style={[Type.caption, styles.publishedHint, { color: c.textMuted }]}>
              Flats with a photo get about twice the calls.
            </Text>

            <Bouncy
              onPress={() => router.replace(`/listing/${published}`)}
              style={[styles.secondary, { borderColor: c.border }]}>
              <Text style={[Type.label, { color: c.text }]}>View listing</Text>
            </Bouncy>

            <Bouncy onPress={reset} haptic="none" style={styles.tertiary}>
              <Text style={[Type.label, { color: c.brandStrong }]}>
                Add another flat in this building
              </Text>
            </Bouncy>
          </Animated.View>
        ) : null}
      </View>
    );
  }

  // Posting without an account has nowhere to attach the listing.
  if (!account) {
    return (
      <View style={[styles.gate, { backgroundColor: c.canvas, paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: true, title: 'Post a to-let' }} />
        <View style={[styles.gateIcon, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="lock-closed-outline" size={30} color={c.brandStrong} />
        </View>
        <Text style={[Type.title, { color: c.text }]}>Account needed</Text>
        <Text style={[Type.body, styles.gateText, { color: c.textMuted }]}>
          Create a free account to pin your building and publish a listing.
        </Text>
        <Bouncy onPress={() => router.push('/auth')} style={[styles.cta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>Create account</Text>
        </Bouncy>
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
          <Bouncy
            onPress={() => router.back()}
            style={[styles.iconButton, Shadow.float, { backgroundColor: c.surface }]}>
            <Ionicons name="chevron-back" size={22} color={c.text} />
          </Bouncy>
          <View style={[styles.pinHint, Shadow.float, { backgroundColor: c.surface }]}>
            <Text style={[Type.label, { color: c.text }]}>Move the map to your building</Text>
            <Text style={[Type.caption, { color: c.textMuted }]}>
              Place the pin on the gate, not the road
            </Text>
          </View>
        </View>

        <View style={[styles.pinFooter, { paddingBottom: insets.bottom + Space.xl }]}>
          <Bouncy
            onPress={useMyLocation}
            style={[styles.iconButton, Shadow.float, { backgroundColor: c.surface }]}>
            <Ionicons name="locate" size={20} color={c.brandStrong} />
          </Bouncy>
          <Bouncy onPress={confirmPin} haptic="medium" style={[styles.cta, styles.ctaGrow, { backgroundColor: c.brand }]}>
            <Text style={[Type.label, { color: c.onBrand }]}>Confirm location</Text>
          </Bouncy>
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
          <Bouncy onPress={() => setStep('pin')} hitSlop={8}>
            <Text style={[Type.caption, { color: c.brandStrong, textDecorationLine: 'underline' }]}>
              Change
            </Text>
          </Bouncy>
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

        <Field
          error={errors.contact}
          label="Contact number"
          value={contact}
          onChange={(next) => {
            contactTouched.current = true;
            setContact(next);
          }}
          placeholder="01XXXXXXXXX"
          numeric
        />

        {Object.keys(errors).length > 0 ? (
          <View style={[styles.error, { backgroundColor: c.surfaceSunken }]}>
            <Ionicons name="alert-circle-outline" size={18} color={c.danger} />
            <Text style={[Type.caption, { color: c.danger, flex: 1 }]}>
              {errors.form ?? 'Check the highlighted fields above.'}
            </Text>
          </View>
        ) : null}

        <Bouncy
          onPress={publish}
          haptic="success"
          disabled={publishing}
          style={[styles.cta, { backgroundColor: c.brand, opacity: publishing ? 0.6 : 1 }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>
            {publishing ? 'Publishing…' : 'Publish listing'}
          </Text>
        </Bouncy>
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
  published: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Space.xl,
    gap: Space.sm,
  },
  publishedHint: { textAlign: 'center', marginBottom: Space.sm },
  secondary: {
    alignItems: 'center',
    paddingVertical: Space.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  tertiary: { alignItems: 'center', paddingVertical: Space.md },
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
