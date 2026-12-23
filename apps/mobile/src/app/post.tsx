import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInLeft, FadeInRight, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountGate } from '@/components/account-gate';
import { Bouncy } from '@/components/bouncy';
import { Celebration } from '@/components/celebration';
import { specLine, TENANT_LABEL } from '@/components/listing-card';
import { PinPicker } from '@/components/pin-picker';
import {
  Button,
  Chip,
  Field,
  IconButton,
  type IconName,
  Notice,
  Segmented,
  Stepper,
  StepProgress,
} from '@/components/ui/kit';
import { Radius, Space, Type, tenantColor, useTheme } from '@/constants/design';
import { Timing } from '@/constants/motion';
import { nearestAreas } from '@/lib/areas';
import { useCommunity } from '@/lib/community';
import type { Listing } from '@/lib/listings';
import { addPhotoToListing } from '@/lib/photos';
import { placeName } from '@/lib/places';
import { useStore } from '@/lib/store';
import {
  digitsOf,
  type ListingDraft,
  type ListingErrors,
  validateListing,
} from '@/lib/validate-listing';
import { plural, shortDate, t, taka } from '@/lib/i18n';

const STEPS = ['pin', 'rooms', 'rent', 'tenant', 'words', 'review'] as const;
type Step = (typeof STEPS)[number];

/** Which fields each step answers for, so it can only be left once they hold up. */
const FIELDS: Record<Step, (keyof ListingDraft)[]> = {
  pin: [],
  rooms: ['beds', 'baths', 'size'],
  rent: ['rent'],
  tenant: [],
  words: ['title', 'area', 'contact'],
  review: ['title', 'area', 'rent', 'beds', 'baths', 'size', 'contact'],
};

/** Local date, not UTC: Dhaka is six hours ahead, so UTC is yesterday until 6am. */
function isoDate(date: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Tenancies here turn over on the first, so those are the dates worth offering. */
function moveInDates(): { key: string; label: string }[] {
  const now = new Date();
  const first = (ahead: number) => new Date(now.getFullYear(), now.getMonth() + ahead, 1);
  return [
    { key: isoDate(now), label: t('Now') },
    { key: isoDate(first(1)), label: shortDate(first(1)) },
    { key: isoDate(first(2)), label: shortDate(first(2)) },
  ];
}

/**
 * Letting a flat, one question at a time.
 *
 * It was a single page of eleven inputs. Owners do this standing up with one
 * thumb, so each step asks about one thing, defaults to the likely answer, and
 * is checked before the next one appears instead of all at once at the end.
 */
export default function PostScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { account, addListing, error, updateProfile, refresh } = useStore();

  // Claiming a photographed board: its owner starts from what it already says.
  const params = useLocalSearchParams<{ sign?: string }>();
  const { signs, removeSign } = useCommunity();
  const [claimed] = useState(() => signs.find((sign) => sign.id === params.sign));

  const [step, setStep] = useState<Step>('pin');
  const [forward, setForward] = useState(true);
  /** Came back from the review to fix one answer, so Next returns there. */
  const [editing, setEditing] = useState(false);
  const [pinned, setPinned] = useState<[number, number] | null>(
    claimed ? [claimed.lng, claimed.lat] : null
  );

  const [beds, setBeds] = useState(claimed?.beds ?? 2);
  const [baths, setBaths] = useState(1);
  const [size, setSize] = useState('');
  const [floor, setFloor] = useState('');
  const [rent, setRent] = useState(claimed?.rent ? String(claimed.rent) : '');
  const [advanceMonths, setAdvanceMonths] = useState(1);
  const [serviceCharge, setServiceCharge] = useState('');
  const [tenantType, setTenantType] = useState<Listing['tenantType']>(claimed?.tenantType ?? 'any');
  const [dates] = useState(moveInDates);
  const [availableFrom, setAvailableFrom] = useState(dates[0].key);
  const [title, setTitle] = useState('');
  const [area, setArea] = useState(claimed?.area ?? '');
  const [contact, setContact] = useState(claimed?.contact ?? account?.phone ?? '');
  const contactTouched = useRef(Boolean(claimed));

  const [tried, setTried] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Set to the new listing id once it is live, which shows the celebration. */
  const [published, setPublished] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [addingPhoto, setAddingPhoto] = useState(false);

  /**
   * The number arrives late for anyone who signs in from the gate below, after
   * the initial state was captured empty. Only fill a field nobody has typed in.
   */
  useEffect(() => {
    if (!contactTouched.current && account?.phone) setContact(account.phone);
  }, [account?.phone]);

  const go = (next: Step, ahead = true) => {
    setTried(false);
    setFailed(false);
    setForward(ahead);
    setStep(next);
  };
  const index = STEPS.indexOf(step);
  const edit = (target: Step) => {
    // What is on its way to the server should be what is on the screen.
    if (publishing) return;
    setEditing(true);
    go(target, false);
  };
  const review = () => {
    setEditing(false);
    go('review');
  };
  const back = () => {
    if (publishing) return;
    if (editing) return review();
    if (index === 0) return router.back();
    go(STEPS[index - 1], false);
  };

  // Android's back button undoes one step. Losing five answers to it once is
  // enough to never post again.
  const backRef = useRef(back);
  useEffect(() => {
    backRef.current = back;
  });
  const midway = Boolean(account) && (index > 0 || editing) && !published;
  useEffect(() => {
    if (!midway) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      backRef.current();
      return true;
    });
    return () => subscription.remove();
  }, [midway]);

  if (published) {
    const addPhoto = async () => {
      setAddingPhoto(true);
      const result = await addPhotoToListing(published);
      if (!result.ok && result.error) Alert.alert(t('Photo not added'), result.error);
      await refresh();
      router.replace(`/listing/${published}`);
    };

    const another = () => {
      // Pin, area, rent and contact stay: they repeat for every unit upstairs.
      setPublished(null);
      setChoosing(false);
      setTitle('');
      setFloor('');
      setSize('');
      go('rooms');
    };

    return (
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <Celebration
          title={t('Your sign is up')}
          subtitle={t('Anyone looking at the map can see it now.')}
          onDone={() => setChoosing(true)}
        />
        {choosing ? (
          <Animated.View
            entering={FadeInUp.duration(Timing.base.duration)}
            style={[styles.after, { paddingBottom: insets.bottom + Space.lg }]}>
            <Button label={t('Add a photo')} icon="camera" loading={addingPhoto} onPress={addPhoto} />
            <Button
              label={t('See the listing')}
              variant="quiet"
              onPress={() => router.replace(`/listing/${published}`)}
            />
            <Button label={t('Add another flat in this building')} variant="plain" onPress={another} />
          </Animated.View>
        ) : null}
      </View>
    );
  }

  if (!account) {
    return (
      <AccountGate
        sign={t('Your flat, here')}
        title={t('Put your flat on the map')}
        body={t('Renters call you directly, so the listing needs an owner. An account is free and takes a minute.')}
      />
    );
  }

  if (step === 'pin') {
    return (
      <PinPicker
        initial={pinned}
        onBack={back}
        onConfirm={(point) => {
          setPinned(point);
          // The nearest neighbourhood is usually right, and is one tap to fix.
          if (!area) setArea(nearestAreas(point[1], point[0], 1)[0]?.name ?? '');
          if (editing) review();
          else go('rooms');
        }}
      />
    );
  }

  const draft: ListingDraft = {
    title,
    area,
    rent,
    beds: String(beds),
    baths: String(baths),
    size,
    contact,
  };
  const found = validateListing(draft);
  const here = Object.fromEntries(
    FIELDS[step].filter((field) => found[field]).map((field) => [field, found[field]])
  ) as ListingErrors;
  // Judged as they type, but only once they have tried to go on.
  const errors = tried ? here : {};
  const rentNumber = Number(digitsOf(rent)) || 0;
  const serviceNumber = Number(digitsOf(serviceCharge)) || 0;

  const publish = async () => {
    if (!pinned || publishing) return;
    setFailed(false);
    setPublishing(true);
    const created = await addListing({
      title: title.trim(),
      area: area.trim(),
      rent: rentNumber,
      beds,
      baths,
      sizeSqft: Number(digitsOf(size)) || 0,
      tenantType,
      availableFrom,
      contact: digitsOf(contact),
      lng: pinned[0],
      lat: pinned[1],
      floor: floor.trim() || undefined,
      advanceMonths,
      serviceCharge: serviceNumber || undefined,
    });
    setPublishing(false);

    // The reason is on the store, and only the next render can read it.
    if (!created) return setFailed(true);

    // Remember the number they published with, so the next flat prefills it.
    if (!account.phone) void updateProfile({ phone: digitsOf(contact) });
    // The real listing replaces the photo of its board.
    if (claimed) removeSign(claimed.id);
    setPublished(created.id);
  };

  const next = () => {
    setTried(true);
    if (Object.keys(here).length) return;
    if (step === 'review') return void publish();
    if (editing) return review();
    go(STEPS[index + 1]);
  };

  const freeFrom = dates.find((date) => date.key === availableFrom)?.label;
  const suggestion = 
    t('{n} bed flat', { n: beds }) + (floor.trim() ? `, ${t('{floor} floor', { floor: floor.trim() })}` : '');

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/* A swipe back would drop every answer; the arrow goes one step. */}
      <Stack.Screen options={{ gestureEnabled: false }} />

      <View style={[styles.header, { paddingTop: insets.top + Space.sm }]}>
        <IconButton icon="arrow-back" label={t('Back one step')} onPress={back} />
        <StepProgress step={index} total={STEPS.length} />
      </View>

      <Animated.View
        key={step}
        entering={(forward ? FadeInRight : FadeInLeft).duration(Timing.base.duration)}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {step === 'rooms' ? (
            <>
              <Heading title={t('How big is it?')} />
              <View>
                <Stepper label={t('Bedrooms')} value={beds} min={1} max={10} onChange={setBeds} />
                <Stepper label={t('Bathrooms')} value={baths} min={1} max={10} onChange={setBaths} />
              </View>
              <View style={styles.pair}>
                <View style={{ flex: 1 }}>
                  <Field
                    label={t('Size in sqft')}
                    hint={t('Optional')}
                    value={size}
                    onChangeText={setSize}
                    error={errors.size}
                    placeholder="900"
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label={t('Floor')} hint={t('Optional')} value={floor} onChangeText={setFloor} placeholder="3rd" />
                </View>
              </View>
            </>
          ) : null}

          {step === 'rent' ? (
            <>
              <Heading title={t('What’s the rent?')} body={t('In taka, per month.')} />
              <RentInput value={rent} onChange={setRent} error={errors.rent} />
              <Stepper
                label={t('Months in advance')}
                value={advanceMonths}
                max={6}
                onChange={setAdvanceMonths}
              />
              {advanceMonths > 1 ? (
                <Notice icon="information-circle">
                  {t('The Premises Rent Control Act limits advance to one month. Renters can filter for that.')}
                </Notice>
              ) : null}
              <Field
                label={t('Service charge a month')}
                hint={t('Optional. Leave empty if it’s in the rent.')}
                value={serviceCharge}
                onChangeText={setServiceCharge}
                placeholder="2000"
                keyboardType="number-pad"
                maxLength={6}
              />
              {rentNumber ? (
                <View style={[styles.total, { borderTopColor: c.border }]}>
                  <Text style={[Type.body, { color: c.textMuted, flex: 1 }]}>{t('Renter pays to move in')}</Text>
                  <Text style={[Type.price, { color: c.text }]}>
                    {taka(rentNumber * (1 + advanceMonths) + serviceNumber)}
                  </Text>
                </View>
              ) : null}
            </>
          ) : null}

          {step === 'tenant' ? (
            <>
              <Heading title={t('Who can rent it?')} body={t('Saying so now saves you both the call.')} />
              <View style={{ gap: Space.md }}>
                <TenantOption
                  type="any"
                  icon="people"
                  label={t('Anyone')}
                  body={t('Families and bachelors both see it')}
                  selected={tenantType}
                  onSelect={setTenantType}
                />
                <TenantOption
                  type="family"
                  icon="home"
                  label={t('Family')}
                  body={t('Hidden from people looking as bachelors')}
                  selected={tenantType}
                  onSelect={setTenantType}
                />
                <TenantOption
                  type="bachelor"
                  icon="person"
                  label={t('Bachelor')}
                  body={t('Students and working singles')}
                  selected={tenantType}
                  onSelect={setTenantType}
                />
              </View>
              <View style={{ gap: Space.md }}>
                <Text style={[Type.title, { color: c.text }]}>{t('Free from')}</Text>
                <Segmented value={availableFrom} onChange={setAvailableFrom} options={dates} />
              </View>
            </>
          ) : null}

          {step === 'words' ? (
            <>
              <Heading title={t('What should the sign say?')} />
              <View style={{ gap: Space.sm }}>
                <Field
                  label={t('Title')}
                  value={title}
                  onChangeText={setTitle}
                  error={errors.title}
                  placeholder={t('3 bed flat, lift and generator')}
                  maxLength={80}
                />
                {title.trim() ? null : (
                  <View style={styles.chips}>
                    <Chip label={t('Use “{title}”', { title: suggestion })} active={false} onPress={() => setTitle(suggestion)} />
                  </View>
                )}
              </View>
              <View style={{ gap: Space.sm }}>
                <Field
                  label={t('Area')}
                  value={area}
                  onChangeText={setArea}
                  error={errors.area}
                  placeholder={t('Dhanmondi 27')}
                  maxLength={60}
                />
                {pinned ? (
                  <View style={styles.chips}>
                    {nearestAreas(pinned[1], pinned[0]).map((option) => (
                      <Chip
                        key={option.name}
                        label={placeName(option.name)}
                        active={area === option.name}
                        onPress={() => setArea(option.name)}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
              <Field
                label={t('Mobile number')}
                hint={t('Shown on the listing. Renters call it directly.')}
                value={contact}
                onChangeText={(value) => {
                  contactTouched.current = true;
                  setContact(value);
                }}
                error={errors.contact}
                placeholder="01XXXXXXXXX"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
              />
            </>
          ) : null}

          {step === 'review' ? (
            <>
              <Heading title={t('Ready to hang?')} body={t('Tap anything to change it.')} />
              <View style={[styles.review, { backgroundColor: c.surface }]}>
                <ReviewRow
                  label={t('Rent')}
                  value={t('{rent} a month', { rent: taka(rentNumber) })}
                  detail={
                    plural(advanceMonths, '{n} month advance', '{n} months advance') +
                    (serviceNumber ? `, ${t('{rent} service charge', { rent: taka(serviceNumber) })}` : '')
                  }
                  onPress={() => edit('rent')}
                />
                <ReviewRow
                  label={t('Title')}
                  value={title.trim()}
                  onPress={() => edit('words')}
                />
                <ReviewRow
                  label={t('Flat')}
                  value={specLine({ beds, baths, sizeSqft: Number(digitsOf(size)) || 0 })}
                  detail={floor.trim() ? t('{floor} floor', { floor: floor.trim() }) : undefined}
                  onPress={() => edit('rooms')}
                />
                <ReviewRow
                  label={t('Where')}
                  value={area.trim()}
                  detail={t('Pinned on the map')}
                  onPress={() => edit('pin')}
                />
                <ReviewRow
                  label={t('For')}
                  value={t(TENANT_LABEL[tenantType])}
                  detail={t('Free from {date}', { date: freeFrom ?? '' })}
                  onPress={() => edit('tenant')}
                />
                <ReviewRow label={t('Calls go to')} value={contact} onPress={() => edit('words')} last />
              </View>
              {failed ? (
                <Notice icon="alert-circle" tone="danger">
                  {t('Not published.')} {error ?? t('Check your connection and try again.')}
                </Notice>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space.md }]}>
        <Button
          label={step === 'review' ? (publishing ? t('Putting it up…') : t('Put the sign up')) : editing ? t('Done') : t('Next')}
          loading={publishing}
          onPress={next}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function Heading({ title, body }: { title: string; body?: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
        {title}
      </Text>
      {body ? <Text style={[Type.body, { color: c.textMuted }]}>{body}</Text> : null}
    </View>
  );
}

/** The one number that matters, at the size it will be read on the listing. */
function RentInput({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string;
}) {
  const c = useTheme();
  const digits = digitsOf(value);
  return (
    <View style={{ gap: Space.sm }}>
      <View style={[styles.rent, { borderBottomColor: error ? c.danger : c.text }]}>
        <Text style={[styles.rentText, { fontFamily: Type.hero.fontFamily, color: digits ? c.text : c.textMuted }]}>৳</Text>
        <TextInput
          value={digits ? Number(digits).toLocaleString('en-US') : ''}
          onChangeText={(text) => onChange(digitsOf(text))}
          placeholder="25,000"
          placeholderTextColor={c.border}
          keyboardType="number-pad"
          maxLength={9}
          autoFocus
          accessibilityLabel={t('Monthly rent in taka')}
          style={[styles.rentText, styles.rentInput, { fontFamily: Type.hero.fontFamily, color: c.text }]}
        />
      </View>
      {error ? (
        <Text style={[Type.caption, { color: c.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function TenantOption({
  type,
  icon,
  label,
  body,
  selected,
  onSelect,
}: {
  type: Listing['tenantType'];
  icon: IconName;
  label: string;
  body: string;
  selected: Listing['tenantType'];
  onSelect: (next: Listing['tenantType']) => void;
}) {
  const c = useTheme();
  const active = selected === type;
  const tenant = tenantColor(type, c);
  return (
    <Bouncy
      onPress={() => onSelect(type)}
      haptic="select"
      accessibilityRole="radio"
      accessibilityLabel={`${label}. ${body}`}
      accessibilityState={{ checked: active }}
      style={[
        styles.option,
        { backgroundColor: c.surface, borderColor: active ? c.brandStrong : c.surface },
      ]}>
      <View style={[styles.optionIcon, { backgroundColor: tenant.bg }]}>
        <Ionicons name={icon} size={22} color={tenant.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[Type.label, { color: c.text }]}>{label}</Text>
        <Text style={[Type.caption, { color: c.textMuted }]}>{body}</Text>
      </View>
      {active ? <Ionicons name="checkmark-circle" size={24} color={c.brandStrong} /> : null}
    </Bouncy>
  );
}

function ReviewRow({
  label,
  value,
  detail,
  onPress,
  last,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  onPress: () => void;
  last?: boolean;
}) {
  const c = useTheme();
  return (
    <Bouncy
      onPress={onPress}
      scaleTo={0.99}
      accessibilityLabel={`${t('Change')}: ${label}, ${value}`}
      style={[styles.reviewRow, last ? null : { borderBottomWidth: 1, borderBottomColor: c.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[Type.caption, { color: c.textMuted }]}>{label}</Text>
        <Text style={[Type.label, { color: c.text }]}>{value}</Text>
        {detail ? <Text style={[Type.caption, { color: c.textMuted }]}>{detail}</Text> : null}
      </View>
      <Ionicons name="pencil" size={16} color={c.textMuted} />
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    paddingHorizontal: Space.lg,
    paddingRight: Space.xl,
  },
  content: { padding: Space.xl, gap: Space.xl, paddingBottom: Space.xl },
  footer: { paddingHorizontal: Space.xl, paddingTop: Space.sm },
  pair: { flexDirection: 'row', gap: Space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  rent: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 2.5 },
  rentText: { fontSize: 46, letterSpacing: -1.4 },
  rentInput: { flex: 1, paddingVertical: Space.sm, paddingLeft: Space.xs },
  total: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: Space.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.lg,
    borderWidth: 2,
  },
  optionIcon: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  review: { borderRadius: Radius.lg, paddingHorizontal: Space.lg },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: Space.md, paddingVertical: Space.md },
  after: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Space.xl, gap: Space.sm },
});
