import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { HangingSign, SignLettering } from '@/components/hanging-sign';
import { ListingRow } from '@/components/listing-row';
import { SaveButton } from '@/components/save-button';
import { Button, type IconName, Notice, Segmented } from '@/components/ui/kit';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useLanguage } from '@/hooks/use-language';
import { describeAlert } from '@/lib/alerts';
import { signPhotoUri, useCommunity } from '@/lib/community';
import { digits, shortDate, t, taka } from '@/lib/i18n';
import {
  buildingKey,
  daysSinceConfirmed,
  freshnessLabel,
  isStale,
  type Listing,
} from '@/lib/listings';
import { ensureNotificationPermission, notificationsAllowed, setupAndroidChannel } from '@/lib/notify';
import { placeName } from '@/lib/places';
import { dueForCheck, reportedGone } from '@/lib/still-free';
import { useStore } from '@/lib/store';

type Hat = 'renting' | 'letting';

/**
 * One account wears two hats, and nobody wears both at once. Splitting them
 * keeps a renter's shortlist from being buried under an owner's buildings.
 */
export default function AccountScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const { account, myListings } = useStore();
  const [chosen, setChosen] = useState<Hat | null>(null);
  // Until they choose, someone with flats posted is here about the flats.
  const hat = chosen ?? (myListings.length ? 'letting' : 'renting');

  return (
    <ScrollView
      style={{ backgroundColor: c.canvas }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (account ? Space.lg : 0), paddingBottom: tabBar + Space.xxl },
      ]}>
      {account ? (
        <>
          <Profile />
          <Segmented
            value={hat}
            onChange={setChosen}
            options={[
              { key: 'renting', label: t('Renting') },
              { key: 'letting', label: t('Letting') },
            ]}
          />
          {hat === 'renting' ? (
            <>
              <Saved />
              <Alerts />
              <Tools />
            </>
          ) : (
            <Buildings />
          )}
        </>
      ) : (
        <>
          <SignedOut />
          <Tools />
        </>
      )}
      <Settings />
    </ScrollView>
  );
}

function SignedOut() {
  const c = useTheme();
  const router = useRouter();

  return (
    <View style={{ gap: Space.xl }}>
      <View style={{ alignItems: 'center' }}>
        <HangingSign width={232} cord={64} tone="brand">
          <SignLettering size={48} color={c.onBrand} />
        </HangingSign>
      </View>
      <View style={{ gap: Space.sm }}>
        <Text style={[Type.display, styles.center, { color: c.text }]} accessibilityRole="header">
          {t('Keep the good ones')}
        </Text>
        <Text style={[Type.body, styles.center, { color: c.textMuted }]}>
          {t('Save flats to compare, and watch an area until the right one opens.')}
        </Text>
      </View>
      <Button label={t('Create a free account or sign in')} onPress={() => router.push('/auth')} />
      <Bouncy
        onPress={() => router.push('/post')}
        style={[styles.owner, { backgroundColor: c.surface }]}>
        <View style={{ flex: 1 }}>
          <Text style={[Type.label, { color: c.text }]}>{t('Have a flat to let?')}</Text>
          <Text style={[Type.caption, { color: c.textMuted }]}>
            {t('Put it on the map. Renters call you, with no broker between.')}
          </Text>
        </View>
        <Ionicons name="arrow-forward" size={20} color={c.text} />
      </Bouncy>
    </View>
  );
}

/** Things that need no account, because they stay on this phone. */
function Tools() {
  const c = useTheme();
  const router = useRouter();
  const { me, anchor, signs } = useCommunity();

  return (
    <Section title={t('While you look')}>
      <View style={[styles.settings, { backgroundColor: c.surface }]}>
        <Setting
          icon="camera-outline"
          label={t('Snap a To-Let sign')}
          onPress={() => router.push('/snap')}
        />
        <Setting
          icon="people-outline"
          label={t('Find a flatmate')}
          value={me ? (me.kind === 'seat' ? t('Seat to fill') : t('Looking')) : ''}
          onPress={() => router.push('/flatmates')}
        />
        <Setting
          icon="flag-outline"
          label={t('My work or university')}
          value={anchor ? placeName(anchor.label) : t('Not set')}
          last
          onPress={() => router.push('/anchor')}
        />
      </View>
      {signs.length ? (
        <>
          <Text style={[Type.label, { color: c.text }]}>{t('Signs you’ve snapped')}</Text>
          {signs.map((sign) => (
            <Bouncy
              key={sign.id}
              scaleTo={0.985}
              onPress={() => router.push(`/sign/${sign.id}`)}
              style={styles.sign}>
              <Image source={{ uri: signPhotoUri(sign) }} style={styles.signPhoto} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={[Type.label, { color: c.text }]}>
                  {sign.rent ? t('{rent} a month', { rent: taka(sign.rent) }) : t('Rent not on the board')}
                </Text>
                <Text style={[Type.caption, { color: c.textMuted }]}>
                  {placeName(sign.area)} · {shortDate(new Date(sign.spottedAt))}
                </Text>
              </View>
            </Bouncy>
          ))}
        </>
      ) : null}
    </Section>
  );
}

function Profile() {
  const c = useTheme();
  const { account: me } = useStore();
  if (!me) return null;

  return (
    <View style={styles.profile}>
      <View style={{ flex: 1 }}>
        <Text style={[Type.display, { color: c.text }]} numberOfLines={1} accessibilityRole="header">
          {me.name}
        </Text>
        <Text style={[Type.body, { color: c.textMuted }]} numberOfLines={1}>
          {me.email ?? me.phone}
        </Text>
      </View>
      {me.picture ? (
        <Image source={{ uri: me.picture }} style={styles.avatar} contentFit="cover" />
      ) : (
        <View style={[styles.avatar, { backgroundColor: c.brand }]}>
          <Text style={[Type.title, { color: c.onBrand }]}>{me.name.slice(0, 1).toUpperCase()}</Text>
        </View>
      )}
    </View>
  );
}

/** Starred flats, so a renter can compare instead of ringing every one. */
function Saved() {
  const c = useTheme();
  const router = useRouter();
  const { savedListings } = useStore();
  const { gone } = useCommunity();

  return (
    <Section title={t('Saved flats')} count={savedListings.length}>
      {savedListings.length ? (
        savedListings.map((listing) => {
          // A saved flat is exactly the one not to cross the city for on spec.
          const rented = listing.status === 'rented';
          return (
            <ListingRow
              key={listing.id}
              listing={listing}
              onPress={() => router.push(`/listing/${listing.id}`)}
              note={
                rented ? (
                  <Text style={[Type.caption, { color: c.danger }]}>{t('Now rented')}</Text>
                ) : reportedGone(listing, gone) ? (
                  <Text style={[Type.caption, { color: c.danger }]}>{t('You said this is gone')}</Text>
                ) : (
                  <Freshness listing={listing} />
                )
              }
              trailing={<SaveButton listingId={listing.id} size={24} variant="plain" />}
            />
          );
        })
      ) : (
        <Empty
          text={t('Tap the star on a flat to keep it here.')}
          action={t('Browse the map')}
          onPress={() => router.navigate('/(tabs)')}
        />
      )}
    </Section>
  );
}

function Alerts() {
  const c = useTheme();
  const router = useRouter();
  const { alerts, removeAlert, matchesForAlert, setFocus } = useStore();

  return (
    <Section title={t('Alerts')} count={alerts.length}>
      {alerts.length ? (
        alerts.map((alert) => {
          const matches = matchesForAlert(alert).length;
          return (
            <View key={alert.id} style={[styles.alert, { backgroundColor: c.surface }]}>
              <Bouncy
                scaleTo={0.985}
                onPress={() => {
                  setFocus({ label: alert.label, lat: alert.lat, lng: alert.lng });
                  router.navigate('/(tabs)');
                }}
                accessibilityLabel={t('Show {place} on the map', { place: placeName(alert.label) })}
                style={{ flex: 1, gap: 2 }}>
                <Text style={[Type.label, { color: c.text }]}>{placeName(alert.label)}</Text>
                <Text style={[Type.caption, { color: c.textMuted }]}>{describeAlert(alert)}</Text>
                <Text style={[Type.caption, { color: matches ? c.good : c.textMuted }]}>
                  {matches ? t('{n} matching now', { n: matches }) : t('Nothing yet')}
                </Text>
              </Bouncy>
              <Remove
                label={t('Remove the {place} alert', { place: placeName(alert.label) })}
                onPress={() =>
                  Alert.alert(t('Stop watching?'), t('You won’t hear about new flats near {place}.', { place: placeName(alert.label) }), [
                    { text: t('Keep it'), style: 'cancel' },
                    { text: t('Stop'), style: 'destructive', onPress: () => void removeAlert(alert.id) },
                  ])
                }
              />
            </View>
          );
        })
      ) : (
        <Empty
          text={t('Find a street you like on the map, then set an alert for it.')}
          action={t('Pick a spot')}
          onPress={() => router.navigate('/(tabs)')}
        />
      )}
    </Section>
  );
}

/** Green is a claim that someone checked, so it is only used when they did. */
function Freshness({ listing }: { listing: Listing }) {
  const c = useTheme();
  const color = isStale(listing)
    ? c.danger
    : daysSinceConfirmed(listing) === null
      ? c.textMuted
      : c.good;
  return <Text style={[Type.caption, { color }]}>{freshnessLabel(listing)}</Text>;
}

/** Owners here hold buildings, not single flats, so units nest under their pin. */
function Buildings() {
  const c = useTheme();
  const router = useRouter();
  const { myListings } = useStore();

  const buildings = Object.entries(
    myListings.reduce<Record<string, Listing[]>>((groups, listing) => {
      (groups[buildingKey(listing)] ??= []).push(listing);
      return groups;
    }, {})
  );

  if (!buildings.length) {
    return (
      <View style={styles.noFlats}>
        <HangingSign width={200} cord={52} tone="surface">
          <Text style={[Type.title, { color: c.text }]}>{t('Your flat, here')}</Text>
        </HangingSign>
        <Text style={[Type.body, styles.center, { color: c.textMuted }]}>
          {t('Pin your building once, then add each flat as it comes free.')}
        </Text>
        <Button label={t('Put a flat on the map')} icon="add" onPress={() => router.push('/post')} />
      </View>
    );
  }

  return (
    <>
      <Button label={t('Add a flat')} icon="add" onPress={() => router.push('/post')} />
      <Reminders />
      {buildings.map(([key, units]) => (
        <Section key={key} title={placeName(units[0].area)} count={units.length}>
          {units.map((listing) => (
            <Unit key={listing.id} listing={listing} />
          ))}
        </Section>
      ))}
    </>
  );
}

/** The weekly "Still free?" needs permission, asked for where it makes sense. */
function Reminders() {
  const c = useTheme();
  const [allowed, recheck] = useNotificationsAllowed();
  if (allowed !== false) return null;

  const turnOn = async () => {
    await setupAndroidChannel();
    if (!(await ensureNotificationPermission().catch(() => false))) void Linking.openSettings();
    recheck();
  };

  return (
    <Notice
      icon="notifications"
      action={
        <Bouncy onPress={() => void turnOn()} hitSlop={12}>
          <Text style={[Type.label, { color: c.text, textDecorationLine: 'underline' }]}>{t('Turn on')}</Text>
        </Bouncy>
      }>
      {t('Get asked once a week if each flat is still free. One tap answers it.')}
    </Notice>
  );
}

function Unit({ listing }: { listing: Listing }) {
  const c = useTheme();
  const router = useRouter();
  const { setListingStatus, removeListing, confirmStillAvailable } = useStore();
  const [busy, setBusy] = useState(false);
  const rented = listing.status === 'rented';
  const due = dueForCheck(listing);

  const run = async (work: Promise<void>) => {
    setBusy(true);
    await work;
    setBusy(false);
  };

  return (
    <View style={[styles.unit, { backgroundColor: c.surface }]}>
      <ListingRow
        listing={listing}
        onPress={() => router.push(`/listing/${listing.id}`)}
        note={
          rented ? (
            <Text style={[Type.caption, { color: c.textMuted }]}>{t('Rented, off the map')}</Text>
          ) : (
            <Freshness listing={listing} />
          )
        }
      />
      <View style={styles.unitActions}>
        {due ? (
          <Button
            label={t('Still free')}
            icon="checkmark"
            disabled={busy}
            onPress={() => void run(confirmStillAvailable(listing.id))}
            style={styles.unitButton}
          />
        ) : null}
        <Button
          label={rented ? t('Put back on the map') : t('Mark rented')}
          variant="quiet"
          disabled={busy}
          onPress={() => void run(setListingStatus(listing.id, rented ? 'available' : 'rented'))}
          style={styles.unitButton}
        />
        <Remove
          label={t('Delete {title}', { title: listing.title })}
          onPress={() =>
            Alert.alert(t('Delete this flat?'), t('“{title}” will be gone for good.', { title: listing.title }), [
              { text: t('Keep it'), style: 'cancel' },
              { text: t('Delete'), style: 'destructive', onPress: () => void removeListing(listing.id) },
            ])
          }
        />
      </View>
    </View>
  );
}

/** Reads the real permission, and again on return from the system settings. */
function useNotificationsAllowed(): [allowed: boolean | null, recheck: () => void] {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const read = useCallback(() => {
    notificationsAllowed()
      .then(setAllowed)
      .catch(() => setAllowed(null));
  }, []);
  useEffect(() => {
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => subscription.remove();
  }, [read]);
  return [allowed, read];
}

function Settings() {
  const c = useTheme();
  const { account, alerts, signOut } = useStore();
  const [allowed] = useNotificationsAllowed();
  const { language, choose } = useLanguage();

  return (
    <Section title={t('Settings')}>
      {alerts.length && allowed === false ? (
        <Notice icon="notifications-off" tone="danger">
          {t('Notifications are off, so your alerts can’t reach you.')}
        </Notice>
      ) : null}
      <View style={[styles.settings, { backgroundColor: c.surface }]}>
        {/* Named in the other language, for whoever cannot read this one. */}
        <Setting
          icon="language"
          label={language === 'en' ? 'বাংলা' : 'English'}
          value={language === 'en' ? 'Switch to Bangla' : 'ইংরেজিতে দেখুন'}
          onPress={() => choose(language === 'en' ? 'bn' : 'en')}
        />
        <Setting
          icon="notifications-outline"
          label={t('Notifications')}
          value={allowed === null ? '' : allowed ? t('On') : t('Off')}
          onPress={() => void Linking.openSettings()}
        />
        <Setting
          icon="map-outline"
          label={t('Map data')}
          value="OpenStreetMap"
          onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright')}
        />
        <Setting
          icon="information-circle-outline"
          label={t('Version')}
          value={Constants.expoConfig?.version ?? ''}
          last={!account}
        />
        {account ? (
          <Setting
            icon="log-out-outline"
            label={t('Sign out')}
            danger
            last
            onPress={() =>
              Alert.alert(t('Sign out?'), t('Your saved flats and alerts stay with your account.'), [
                { text: t('Cancel'), style: 'cancel' },
                { text: t('Sign out'), style: 'destructive', onPress: () => void signOut() },
              ])
            }
          />
        ) : null}
      </View>
    </Section>
  );
}

function Setting({
  icon,
  label,
  value,
  onPress,
  danger,
  last,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
}) {
  const c = useTheme();
  const color = danger ? c.danger : c.text;
  return (
    <Bouncy
      onPress={onPress}
      scaleTo={onPress ? 0.99 : 1}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={[styles.setting, last ? null : { borderBottomWidth: 1, borderBottomColor: c.border }]}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[Type.body, { color, flex: 1 }]}>{label}</Text>
      {value ? <Text style={[Type.caption, { color: c.textMuted }]}>{value}</Text> : null}
      {onPress && !danger ? <Ionicons name="chevron-forward" size={16} color={c.textMuted} /> : null}
    </Bouncy>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ gap: Space.md }}>
      <Text style={[Type.title, { color: c.text }]} accessibilityRole="header">
        {title}
        {count ? <Text style={{ color: c.textMuted }}>{`  ${digits(count)}`}</Text> : null}
      </Text>
      {children}
    </View>
  );
}

function Empty({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={[styles.empty, { borderColor: c.border }]}>
      <Text style={[Type.body, { color: c.textMuted }]}>{text}</Text>
      <Bouncy onPress={onPress} hitSlop={12} style={styles.emptyAction}>
        <Text style={[Type.label, { color: c.text }]}>{action}</Text>
        <Ionicons name="arrow-forward" size={16} color={c.text} />
      </Bouncy>
    </View>
  );
}

function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <Bouncy onPress={onPress} accessibilityLabel={label} style={styles.remove}>
      <Ionicons name="trash-outline" size={20} color={c.danger} />
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Space.xl, gap: Space.xxl },
  center: { textAlign: 'center' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: Space.lg },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  owner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.lg,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingLeft: Space.lg,
    paddingRight: Space.sm,
    paddingVertical: Space.md,
    borderRadius: Radius.lg,
  },
  sign: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  signPhoto: { width: 60, height: 60, borderRadius: Radius.md },
  noFlats: { gap: Space.lg, alignItems: 'center' },
  unit: { padding: Space.md, gap: Space.md, borderRadius: Radius.lg },
  unitActions: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  unitButton: { flex: 1, minHeight: 46, paddingHorizontal: Space.md },
  settings: { borderRadius: Radius.lg, paddingHorizontal: Space.lg },
  setting: { flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 54 },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: Radius.lg, padding: Space.lg, gap: Space.md },
  emptyAction: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  remove: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
});
