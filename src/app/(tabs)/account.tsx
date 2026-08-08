import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { ListingPhoto } from '@/components/listing-photo';
import { SaveButton } from '@/components/save-button';
import { Radius, Shadow, Space, Type, useTheme } from '@/constants/design';
import { describeAlert } from '@/lib/alerts';
import {
  buildingKey,
  formatRentFull,
  freshnessLabel,
  isStale,
  type Listing,
} from '@/lib/listings';
import { useStore } from '@/lib/store';

export default function AccountScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { account, myListings, alerts, savedListings } = useStore();

  const live = myListings.filter((listing) => listing.status !== 'rented').length;

  return (
    <ScrollView
      style={{ backgroundColor: c.canvas }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingTop: insets.top + Space.lg,
        paddingBottom: insets.bottom + 110,
        gap: Space.xl,
      }}>
      {account ? (
        <>
          <ProfileHeader />
          <StatRow saved={savedListings.length} alerts={alerts.length} live={live} />
          <SavedSection />
          <AlertsSection />
          {/* Letting is the second hat, so it sits below what a renter came for. */}
          <PrimaryAction />
          <BuildingsSection />
        </>
      ) : (
        <>
          <SignedOutHeader />
          <SignedOutPitch />
        </>
      )}

      <SettingsSection />
    </ScrollView>
  );
}

/** Identity block: photo when Google supplied one, initial otherwise. */
function ProfileHeader() {
  const c = useTheme();
  const { account: me } = useStore();
  if (!me) return null;

  return (
    <View style={styles.section}>
      <View style={[styles.profile, Shadow.card, { backgroundColor: c.surface }]}>
        {me.picture ? (
          <Image source={{ uri: me.picture }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: c.brand }]}>
            <Text style={[Type.title, { color: c.onBrand }]}>
              {me.name.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[Type.title, { color: c.text }]} numberOfLines={1}>
            {me.name}
          </Text>
          <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
            {me.email ?? me.phone ?? 'WalkToLet account'}
          </Text>
        </View>

        <View style={[styles.verified, { backgroundColor: c.brandSoft }]}>
          <Ionicons
            name={me.provider === 'google' ? 'shield-checkmark' : 'mail'}
            size={13}
            color={c.brandStrong}
          />
          <Text style={[Type.micro, { color: c.brandStrong }]}>
            {me.provider === 'google' ? 'GOOGLE' : 'EMAIL'}
          </Text>
        </View>
      </View>

      {/* Google accounts arrive without a number, but listings need one. */}
      {!me.phone ? (
        <View style={[styles.notice, { backgroundColor: c.surfaceSunken }]}>
          <Ionicons name="information-circle-outline" size={17} color={c.textMuted} />
          <Text style={[Type.caption, { color: c.textMuted, flex: 1 }]}>
            Add a contact number when you post — renters call it directly.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function StatRow({ saved, alerts, live }: { saved: number; alerts: number; live: number }) {
  const c = useTheme();

  // Renting is the common case, so the renter's own numbers lead.
  const stats = [
    { label: 'Saved', value: saved },
    { label: 'Alerts', value: alerts },
    { label: 'Live listings', value: live },
  ];

  return (
    <View style={[styles.section, styles.stats]}>
      {stats.map((stat) => (
        <View key={stat.label} style={[styles.stat, { backgroundColor: c.surfaceSunken }]}>
          <Text style={[Type.display, { color: c.text }]}>{stat.value}</Text>
          <Text style={[Type.caption, { color: c.textMuted }]}>{stat.label}</Text>
        </View>
      ))}
    </View>
  );
}

function PrimaryAction() {
  const c = useTheme();
  const router = useRouter();

  return (
    <View style={styles.section}>
      <Bouncy
        onPress={() => router.push('/post')}
        haptic="medium"
        style={[styles.cta, Shadow.card, { backgroundColor: c.brand }]}>
        <Ionicons name="add-circle" size={22} color={c.onBrand} />
        <View style={{ flex: 1 }}>
          <Text style={[Type.label, { color: c.onBrand }]}>Post a to-let</Text>
          <Text style={[Type.caption, { color: c.onBrand, opacity: 0.85 }]}>
            Pin your building, add the flat
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.onBrand} />
      </Bouncy>
    </View>
  );
}

/** Leads with what a renter gets, because most people arrive looking, not letting. */
function SignedOutHeader() {
  const c = useTheme();
  const router = useRouter();

  return (
    <View style={styles.section}>
      <View style={[styles.hero, { backgroundColor: c.brandSoft }]}>
        <View style={[styles.heroMark, { backgroundColor: c.brand }]}>
          <Ionicons name="star" size={26} color={c.onBrand} />
        </View>
        <Text style={[Type.title, { color: c.text }]}>Save flats, get told first</Text>
        <Text style={[Type.body, styles.heroText, { color: c.textMuted }]}>
          Star the flats worth a second look, and watch an area so the next one that opens finds you
          — instead of you walking the same roads again.
        </Text>
        <Bouncy
          onPress={() => router.push('/auth')}
          haptic="medium"
          style={[styles.heroCta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>Create free account</Text>
        </Bouncy>
      </View>
    </View>
  );
}

/** The other half of the same account — you can let a flat and rent one. */
function SignedOutPitch() {
  const c = useTheme();
  const router = useRouter();

  return (
    <View style={styles.section}>
      <Bouncy
        onPress={() => router.push('/auth')}
        style={[styles.row, { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1 }]}>
        <View style={[styles.rowIcon, { backgroundColor: c.surfaceSunken }]}>
          <Ionicons name="business" size={18} color={c.textMuted} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[Type.label, { color: c.text }]}>Own a flat?</Text>
          <Text style={[Type.caption, { color: c.textMuted }]}>
            The same account puts your to-let on the map — no broker, no commission.
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
      </Bouncy>
    </View>
  );
}

/** Starred flats, so a renter can compare instead of ringing every one. */
function SavedSection() {
  const c = useTheme();
  const router = useRouter();
  const { savedListings } = useStore();

  return (
    <View style={[styles.section, { gap: Space.sm }]}>
      <SectionTitle title="Saved flats" count={savedListings.length} />

      {savedListings.length === 0 ? (
        <EmptyCard
          icon="star-outline"
          text="Nothing saved yet. Tap the star on a flat to keep it here."
        />
      ) : null}

      {savedListings.map((listing) => (
        <Bouncy
          key={listing.id}
          onPress={() => router.push(`/listing/${listing.id}`)}
          style={[
            styles.row,
            Shadow.card,
            { backgroundColor: c.surface },
          ]}>
          <ListingPhoto listing={listing} style={styles.thumb} iconSize={20} showArea={false} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[Type.price, { color: c.text }]}>{formatRentFull(listing.rent)}</Text>
            <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
              {listing.area} · {listing.beds} bed
            </Text>
            {/* A saved flat is exactly the one you must not cross the city for
                on spec, so its freshness matters more here than anywhere. */}
            <Text
              style={[
                Type.caption,
                { color: listing.status === 'rented' || isStale(listing) ? c.danger : c.textMuted },
              ]}>
              {listing.status === 'rented' ? 'Now rented' : freshnessLabel(listing)}
            </Text>
          </View>
          <SaveButton listingId={listing.id} size={19} variant="plain" />
        </Bouncy>
      ))}
    </View>
  );
}

function AlertsSection() {
  const c = useTheme();
  const { alerts, removeAlert, matchesForAlert } = useStore();

  return (
    <View style={[styles.section, { gap: Space.sm }]}>
      <SectionTitle title="My alerts" count={alerts.length} />

      {alerts.length === 0 ? (
        <EmptyCard
          icon="notifications-off-outline"
          text="No alerts yet. On the map, tap “Alert me here” to be told when a flat opens up."
        />
      ) : null}

      {alerts.map((alert) => {
        const matches = matchesForAlert(alert);

        return (
          <View key={alert.id} style={[styles.row, Shadow.card, { backgroundColor: c.surface }]}>
            <View style={[styles.rowIcon, { backgroundColor: c.brandSoft }]}>
              <Ionicons name="notifications" size={18} color={c.brandStrong} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[Type.label, { color: c.text }]}>{alert.label}</Text>
              <Text style={[Type.caption, { color: c.textMuted }]}>{describeAlert(alert)}</Text>
              <Text
                style={[Type.caption, { color: matches.length ? c.brandStrong : c.textMuted }]}>
                {matches.length ? `${matches.length} matching now` : 'Nothing matching yet'}
              </Text>
            </View>
            <Bouncy onPress={() => removeAlert(alert.id)} hitSlop={10} scaleTo={0.85}>
              <Ionicons name="trash-outline" size={18} color={c.danger} />
            </Bouncy>
          </View>
        );
      })}
    </View>
  );
}

/** Owners here hold buildings, not single flats, so units nest under their pin. */
function BuildingsSection() {
  const c = useTheme();
  const router = useRouter();
  const { myListings, setListingStatus, removeListing, confirmStillAvailable } = useStore();

  const buildings = myListings.reduce<Record<string, Listing[]>>((groups, listing) => {
    (groups[buildingKey(listing)] ??= []).push(listing);
    return groups;
  }, {});

  const confirmDelete = (id: string, title: string) => {
    Alert.alert('Delete listing?', `"${title}" will be removed from the map.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => removeListing(id) },
    ]);
  };

  return (
    <View style={[styles.section, { gap: Space.sm }]}>
      <SectionTitle title="My buildings" count={Object.keys(buildings).length} />

      {myListings.length === 0 ? (
        <EmptyCard icon="business-outline" text="Nothing posted yet. Your flats will show here." />
      ) : null}

      {Object.entries(buildings).map(([key, units]) => (
        <View key={key} style={[styles.building, { borderColor: c.border }]}>
          <View style={styles.buildingHeader}>
            <Ionicons name="business" size={15} color={c.textMuted} />
            <Text style={[Type.caption, { color: c.textMuted, flex: 1 }]}>
              {units[0].area} · {units.length} flat{units.length === 1 ? '' : 's'}
            </Text>
            <Bouncy onPress={() => router.push('/post')} hitSlop={8} scaleTo={0.9}>
              <Text style={[Type.caption, { color: c.brandStrong }]}>+ Add flat</Text>
            </Bouncy>
          </View>

          {units.map((listing) => {
            const rented = listing.status === 'rented';
            const stale = isStale(listing);

            return (
              <View key={listing.id} style={[styles.unit, { backgroundColor: c.surface }]}>
                <Bouncy
                  style={styles.unitMain}
                  onPress={() => router.push(`/listing/${listing.id}`)}>
                  <ListingPhoto
                    listing={listing}
                    style={styles.thumb}
                    iconSize={20}
                    showArea={false}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[Type.price, { color: c.text }]}>
                      {formatRentFull(listing.rent)}
                    </Text>
                    <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
                      {listing.floor ? `${listing.floor} floor · ` : ''}
                      {listing.title}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
                </Bouncy>

                {stale && !rented ? (
                  <Bouncy
                    onPress={() => confirmStillAvailable(listing.id)}
                    haptic="success"
                    style={[styles.reconfirm, { backgroundColor: c.surfaceSunken }]}>
                    <Ionicons name="alert-circle-outline" size={15} color={c.danger} />
                    <Text style={[Type.caption, { color: c.danger, flex: 1 }]}>
                      {freshnessLabel(listing)}
                    </Text>
                    <Text style={[Type.caption, { color: c.brandStrong }]}>Still free</Text>
                  </Bouncy>
                ) : null}

                <View style={styles.unitActions}>
                  <Bouncy
                    onPress={() => setListingStatus(listing.id, rented ? 'available' : 'rented')}
                    haptic="medium"
                    style={[
                      styles.chip,
                      { backgroundColor: rented ? c.surfaceSunken : c.brandSoft },
                    ]}>
                    <Ionicons
                      name={rented ? 'refresh-outline' : 'checkmark-circle-outline'}
                      size={14}
                      color={rented ? c.textMuted : c.brandStrong}
                    />
                    <Text
                      style={[Type.caption, { color: rented ? c.textMuted : c.brandStrong }]}>
                      {rented ? 'Rented — relist' : 'Mark rented'}
                    </Text>
                  </Bouncy>

                  <Bouncy
                    onPress={() => confirmDelete(listing.id, listing.title)}
                    hitSlop={8}
                    scaleTo={0.85}>
                    <Ionicons name="trash-outline" size={17} color={c.danger} />
                  </Bouncy>
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function SettingsSection() {
  const c = useTheme();
  const { account, signOut } = useStore();

  return (
    <View style={[styles.section, { gap: Space.sm }]}>
      <SectionTitle title="Settings" />

      <View style={[styles.group, { backgroundColor: c.surface, borderColor: c.border }]}>
        <SettingRow icon="notifications-outline" label="Alert notifications" value="On" />
        <Divider />
        <SettingRow icon="map-outline" label="Map data" value="OpenStreetMap" />
        <Divider />
        <SettingRow icon="information-circle-outline" label="Version" value="1.0.3 (4)" />

        {account ? (
          <>
            <Divider />
            <Bouncy
              haptic="none"
              onPress={() =>
                Alert.alert('Sign out?', 'Your saved flats and alerts stay on this device.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign out', style: 'destructive', onPress: signOut },
                ])
              }
              style={styles.setting}>
              <Ionicons name="log-out-outline" size={19} color={c.danger} />
              <Text style={[Type.body, { color: c.danger, flex: 1 }]}>Sign out</Text>
            </Bouncy>
          </>
        ) : null}
      </View>
    </View>
  );
}

function SettingRow({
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
    <View style={styles.setting}>
      <Ionicons name={icon} size={19} color={c.textMuted} />
      <Text style={[Type.body, { color: c.text, flex: 1 }]}>{label}</Text>
      <Text style={[Type.caption, { color: c.textMuted }]}>{value}</Text>
    </View>
  );
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
  const c = useTheme();

  return (
    <View style={styles.sectionTitle}>
      <Text style={[Type.label, { color: c.text }]}>{title}</Text>
      {count !== undefined ? (
        <View style={[styles.badge, { backgroundColor: c.surfaceSunken }]}>
          <Text style={[Type.micro, { color: c.textMuted }]}>{count}</Text>
        </View>
      ) : null}
    </View>
  );
}

function EmptyCard({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const c = useTheme();

  return (
    <View style={[styles.empty, { backgroundColor: c.surfaceSunken }]}>
      <Ionicons name={icon} size={22} color={c.textMuted} />
      <Text style={[Type.caption, styles.center, { color: c.textMuted, flex: 1 }]}>{text}</Text>
    </View>
  );
}

function Divider() {
  const c = useTheme();
  return <View style={[styles.divider, { backgroundColor: c.border }]} />;
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: Space.xl, gap: Space.md },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  badge: { paddingHorizontal: Space.sm, paddingVertical: 2, borderRadius: Radius.pill },

  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.lg,
  },
  avatar: { width: 52, height: 52, borderRadius: Radius.pill },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Space.sm,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    padding: Space.md,
    borderRadius: Radius.md,
  },

  stats: { flexDirection: 'row', gap: Space.sm },
  stat: { flex: 1, alignItems: 'center', paddingVertical: Space.md, borderRadius: Radius.md },

  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.lg,
  },

  hero: { alignItems: 'center', gap: Space.sm, padding: Space.xl, borderRadius: Radius.lg },
  heroMark: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.xs,
  },
  heroText: { textAlign: 'center' },
  heroCta: {
    marginTop: Space.sm,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.md,
    borderRadius: Radius.md,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.md,
    borderRadius: Radius.md,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  building: { borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  buildingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  unit: { padding: Space.md, gap: Space.sm },
  unitMain: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  thumb: { width: 54, height: 54, borderRadius: Radius.sm },
  unitActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reconfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    padding: Space.sm,
    borderRadius: Radius.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    borderRadius: Radius.pill,
  },

  group: { borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 52 },

  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.md,
  },
  center: { lineHeight: 18 },
});
