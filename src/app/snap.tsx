import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { HangingSign, SignLettering } from '@/components/hanging-sign';
import { OnlyHere } from '@/components/only-here';
import { PinPicker } from '@/components/pin-picker';
import { Screen } from '@/components/screen';
import { Button, Chip, Field, Notice, Segmented } from '@/components/ui/kit';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { nearestAreas } from '@/lib/areas';
import { useCommunity } from '@/lib/community';
import { t } from '@/lib/i18n';
import type { Listing } from '@/lib/listings';
import { placeName } from '@/lib/places';
import { alreadyOnMap, mobileNumber, numberInPhoto, readSign } from '@/lib/signs';
import { useStore } from '@/lib/store';
import { digitsOf, MAX_RENT, MIN_RENT } from '@/lib/validate-listing';
import { readLines } from '../../modules/sign-reader';

type Point = [lng: number, lat: number];

/** Long enough for a fix between buildings, short enough to stand still for. */
const FIX_TIMEOUT_MS = 8000;

/** Where the phone is now, or null if that is off, refused, or too slow. */
async function whereAmI(): Promise<Point | null> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), FIX_TIMEOUT_MS)),
    ]);
    return fix && [fix.coords.longitude, fix.coords.latitude];
  } catch {
    return null;
  }
}

/**
 * Photograph a To-Let board and put it on the map.
 *
 * Most owners in Dhaka will never open an app, but their boards are already
 * hanging. The phone reads what it can; the person checks it, because a wrong
 * number sends strangers' calls to somebody else.
 */
export default function SnapScreen() {
  const c = useTheme();
  const router = useRouter();
  const { availableListings } = useStore();
  const { signs, addSign } = useCommunity();

  const [photo, setPhoto] = useState<string | null>(null);
  const [lines, setLines] = useState<string[] | null>(null);
  const [point, setPoint] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [area, setArea] = useState('');
  const [contact, setContact] = useState('');
  const [rent, setRent] = useState('');
  const [beds, setBeds] = useState(0);
  const [tenantType, setTenantType] = useState<Listing['tenantType']>('any');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  const place = (next: Point) => {
    setPoint(next);
    setArea(nearestAreas(next[1], next[0], 1)[0]?.name ?? '');
  };

  const begin = (uri: string, here: boolean) => {
    setPhoto(uri);
    setLines(null);
    setPoint(null);
    setTried(false);
    setContact('');
    setRent('');
    setBeds(0);
    setTenantType('any');

    void readLines(uri).then((found) => {
      const read = readSign(found);
      setLines(found);
      // Only fill what nobody has typed while the photo was being read.
      setContact((typed) => typed || (read.contact ?? ''));
      setRent((typed) => typed || (read.rent ? String(read.rent) : ''));
      setBeds((chosen) => chosen || Math.min(read.beds ?? 0, 4));
      setTenantType((chosen) => (chosen === 'any' ? (read.tenantType ?? 'any') : chosen));
    });

    // An older photo from the gallery says nothing about where it was taken.
    if (!here) return setPlacing(true);
    setLocating(true);
    void whereAmI().then((found) => {
      setLocating(false);
      if (found) place(found);
      else setPlacing(true);
    });
  };

  // Android may close the app while the camera is open. The photo is waiting.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void ImagePicker.getPendingResultAsync()
      .then((pending) => {
        if (pending && 'assets' in pending && pending.assets?.[0]) begin(pending.assets[0].uri, false);
      })
      .catch(() => {});
    // Once, on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) begin(result.assets[0].uri, false);
  };

  const take = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('Camera is off'), t('Allow the camera in Settings, or choose a photo you already have.'), [
        { text: t('Not now'), style: 'cancel' },
        permission.canAskAgain
          ? { text: t('Choose a photo'), onPress: () => void pick() }
          : { text: t('Open settings'), onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    try {
      const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (!result.canceled) begin(result.assets[0].uri, true);
    } catch {
      Alert.alert(t('The camera didn’t open'), t('Choose a photo you already have instead.'), [
        { text: t('Not now'), style: 'cancel' },
        { text: t('Choose a photo'), onPress: () => void pick() },
      ]);
    }
  };

  if (placing) {
    return (
      <PinPicker
        initial={point}
        onBack={() => {
          setPlacing(false);
          // Without a place there is nothing to put on the map.
          if (!point) setPhoto(null);
        }}
        onConfirm={(next) => {
          place(next);
          setPlacing(false);
        }}
      />
    );
  }

  if (!photo) {
    return (
      <Screen
        title={t('Snap a To-Let sign')}
        body={t('See a board on a gate? Take its photo. We read the number and rent, and pin it here.')}
        footer={
          <>
            <Button label={t('Take a photo')} icon="camera" onPress={() => void take()} />
            <Button label={t('Choose from gallery')} variant="plain" onPress={() => void pick()} />
          </>
        }>
        <View style={{ alignItems: 'center', paddingVertical: Space.lg }}>
          <HangingSign width={232} cord={60} tone="brand">
            <SignLettering size={48} color={c.onBrand} />
            <Text style={[Type.label, { color: c.onBrand }]}>01XXX-XXXXXX</Text>
          </HangingSign>
        </View>
        <Tip text={t('Stand at the gate, so the pin lands on the right building.')} />
        <Tip text={t('Fill the frame with the board, and keep people out of it.')} />
        <Tip text={t('Only snap boards hung in public. Never a number from a private message.')} />
      </Screen>
    );
  }

  const spot = point && { lng: point[0], lat: point[1], contact };
  const sameSign = spot && mobileNumber(contact) ? alreadyOnMap(spot, signs) : null;
  const sameListing = spot && mobileNumber(contact) ? alreadyOnMap(spot, availableListings) : null;
  const duplicate = sameListing ?? sameSign;

  const number = mobileNumber(contact);
  const amount = Number(digitsOf(rent)) || undefined;
  const found: { contact?: string; rent?: string; area?: string } = {};
  if (!number) found.contact = t('Enter an 11-digit mobile number.');
  if (amount && (amount < MIN_RENT || amount > MAX_RENT)) found.rent = t('Check the amount.');
  if (area.trim().length < 2) found.area = t('Which area is it in?');
  // Judged as they type, but only once they have tried to go on.
  const errors = tried ? found : {};

  const save = async () => {
    if (!point || saving) return;
    setTried(true);
    if (!number || Object.keys(found).length) return;

    setSaving(true);
    try {
      const sign = await addSign(
        {
          lng: point[0],
          lat: point[1],
          area: area.trim(),
          contact: number,
          rent: amount,
          beds: beds || undefined,
          tenantType,
        },
        photo
      );
      router.replace(`/sign/${sign.id}`);
    } catch {
      setSaving(false);
      Alert.alert(t('Not saved'), t('The photo could not be stored. Check for free space and try again.'));
    }
  };

  // Typing a number the photo does not show is how a prank gets in, and how a
  // slipped digit does. It can still be right: a reader misses painted ones.
  const unseen =
    Boolean(lines?.length) && Boolean(mobileNumber(contact)) && !numberInPhoto(contact, lines ?? []);

  return (
    <Screen
      title={t('Check what it says')}
      onBack={() => setPhoto(null)}
      footer={
        duplicate ? (
          <Button
            label={t('See the one on the map')}
            onPress={() =>
              router.replace(sameListing ? `/listing/${sameListing.id}` : `/sign/${duplicate.id}`)
            }
          />
        ) : (
          <Button
            label={t('Pin it on the map')}
            loading={saving || locating}
            disabled={!point}
            onPress={() => void save()}
          />
        )
      }>
      <View>
        <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" accessibilityLabel={t('Your photo')} />
        <Button label={t('Retake')} icon="camera" variant="board" onPress={() => void take()} style={styles.retake} />
      </View>

      {duplicate ? (
        <Notice icon="checkmark-circle" tone="good">
          {t('This board is already on the map.')}
        </Notice>
      ) : lines === null ? (
        <View style={styles.reading}>
          <ActivityIndicator color={c.text} />
          <Text style={[Type.body, { color: c.textMuted }]}>{t('Reading the board…')}</Text>
        </View>
      ) : unseen ? (
        <Notice icon="alert-circle" tone="danger">
          {t('We can’t see this number in the photo. Check every digit.')}
        </Notice>
      ) : contact && lines.length ? (
        <Notice icon="scan" tone="brand">
          {t('Read from your photo. Check it before you pin it.')}
        </Notice>
      ) : (
        <Notice icon="scan">{t('We couldn’t read a number here. Type what the board says.')}</Notice>
      )}

      <Field
        label={t('Mobile number')}
        value={contact}
        onChangeText={setContact}
        error={errors.contact}
        placeholder="01XXXXXXXXX"
        keyboardType="phone-pad"
        maxLength={20}
      />
      <Field
        label={t('Rent a month')}
        hint={t('Leave empty if the board doesn’t say.')}
        value={rent}
        onChangeText={setRent}
        error={errors.rent}
        placeholder="18000"
        keyboardType="number-pad"
        maxLength={7}
      />
      <View style={{ gap: Space.sm }}>
        <Text style={[Type.label, { color: c.text }]}>{t('Bedrooms')}</Text>
        <Segmented
          value={beds}
          onChange={setBeds}
          options={[
            { key: 0, label: '?' },
            { key: 1, label: t('{n}', { n: 1 }) },
            { key: 2, label: t('{n}', { n: 2 }) },
            { key: 3, label: t('{n}', { n: 3 }) },
            { key: 4, label: t('{n}+', { n: 4 }) },
          ]}
        />
      </View>
      <View style={{ gap: Space.sm }}>
        <Text style={[Type.label, { color: c.text }]}>{t('Who it’s for')}</Text>
        <Segmented
          value={tenantType}
          onChange={setTenantType}
          options={[
            { key: 'any', label: t('Not said') },
            { key: 'family', label: t('Family') },
            { key: 'bachelor', label: t('Bachelor') },
          ]}
        />
      </View>
      <View style={{ gap: Space.sm }}>
        <Field label={t('Area')} value={area} onChangeText={setArea} error={errors.area} maxLength={60} />
        <View style={styles.chips}>
          {point
            ? nearestAreas(point[1], point[0]).map((option) => (
                <Chip
                  key={option.name}
                  label={placeName(option.name)}
                  active={area === option.name}
                  onPress={() => setArea(option.name)}
                />
              ))
            : null}
        </View>
      </View>
      <Bouncy
        onPress={() => setPlacing(true)}
        scaleTo={0.99}
        style={[styles.where, { backgroundColor: c.surface }]}>
        <Text style={[Type.body, { color: c.text, flex: 1 }]}>
          {locating ? t('Finding you…') : t('Pinned on the map')}
        </Text>
        <Text style={[Type.label, { color: c.text }]}>{t('Move the pin')}</Text>
      </Bouncy>
      <OnlyHere />
    </Screen>
  );
}

function Tip({ text }: { text: string }) {
  const c = useTheme();
  return (
    <View style={styles.tip}>
      <View style={[styles.dot, { backgroundColor: c.brand }]} />
      <Text style={[Type.body, { color: c.text, flex: 1 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 220, borderRadius: Radius.lg },
  retake: { position: 'absolute', right: Space.sm, bottom: Space.sm, minHeight: 42, paddingHorizontal: Space.lg },
  reading: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  where: { flexDirection: 'row', alignItems: 'center', gap: Space.md, padding: Space.lg, borderRadius: Radius.lg },
  tip: { flexDirection: 'row', gap: Space.md },
  dot: { width: 10, height: 10, marginTop: 7, borderRadius: Radius.pill },
});
