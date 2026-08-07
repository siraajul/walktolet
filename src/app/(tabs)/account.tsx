import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ListingPhoto } from '@/components/listing-photo';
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
  const { owner, myListings, alerts } = useStore();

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
      {owner ? (
        <>
          <ProfileHeader />
          <StatRow listings={myListings.length} live={live} alerts={alerts.length} />
          <PrimaryAction />
          <BuildingsSection />
        </>
      ) : (
        <SignedOutHeader />
      )}

      <AlertsSection />
      <SettingsSection />
    </ScrollView>
  );
}

/** Identity block: photo when Google supplied one, initial otherwise. */
function ProfileHeader() {
  const c = useTheme();
  const { owner } = useStore();
  if (!owner) return null;

  return (
    <View style={styles.section}>
      <View style={[styles.profile, Shadow.card, { backgroundColor: c.surface }]}>
        {owner.picture ? (
          <Image source={{ uri: owner.picture }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: c.brand }]}>
            <Text style={[Type.title, { color: c.onBrand }]}>
              {owner.name.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[Type.title, { color: c.text }]} numberOfLines={1}>
            {owner.name}
          </Text>
          <Text style={[Type.caption, { color: c.textMuted }]} numberOfLines={1}>
            {owner.email ?? owner.phone ?? 'Owner account'}
          </Text>
        </View>

        <View style={[styles.verified, { backgroundColor: c.brandSoft }]}>
          <Ionicons
            name={owner.email ? 'shield-checkmark' : 'call'}
            size={13}
            color={c.brandStrong}
          />
          <Text style={[Type.micro, { color: c.brandStrong }]}>
            {owner.email ? 'GOOGLE' : 'PHONE'}
          </Text>
        </View>
      </View>

      {/* Google accounts arrive without a number, but listings need one. */}
      {!owner.phone ? (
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

function StatRow({ listings, live, alerts }: { listings: number; live: number; alerts: number }) {
  const c = useTheme();

  const stats = [
    { label: 'Listings', value: listings },
    { label: 'Live now', value: live },
    { label: 'Alerts', value: alerts },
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
      <Pressable
        onPress={() => router.push('/post')}
        style={({ pressed }) => [
          styles.cta,
          Shadow.card,
          { backgroundColor: c.brand, opacity: pressed ? 0.9 : 1 },
        ]}>
        <Ionicons name="add-circle" size={22} color={c.onBrand} />
        <View style={{ flex: 1 }}>
          <Text style={[Type.label, { color: c.onBrand }]}>Post a to-let</Text>
          <Text style={[Type.caption, { color: c.onBrand, opacity: 0.85 }]}>
            Pin your building, add the flat
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.onBrand} />
      </Pressable>
    </View>
  );
}

function SignedOutHeader() {
  const c = useTheme();
  const router = useRouter();

  return (
    <View style={styles.section}>
      <View style={[styles.hero, { backgroundColor: c.brandSoft }]}>
        <View style={[styles.heroMark, { backgroundColor: c.brand }]}>
          <Ionicons name="home" size={26} color={c.onBrand} />
        </View>
        <Text style={[Type.title, { color: c.text }]}>Own a flat?</Text>
        <Text style={[Type.body, styles.heroText, { color: c.textMuted }]}>
          Put your to-let on the map, where people walking your street will actually see it — no
          broker, no commission.
        </Text>
        <Pressable
          onPress={() => router.push('/auth')}
          style={[styles.heroCta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>Create owner account</Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Alerts belong to the device, not to an owner account — a renter watching an
 * area should never be asked to sign up for anything.
 */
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
            <Pressable onPress={() => removeAlert(alert.id)} hitSlop={10}>
              <Ionicons name="trash-outline" size={18} color={c.danger} />
            </Pressable>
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
            <Pressable onPress={() => router.push('/post')} hitSlop={8}>
              <Text style={[Type.caption, { color: c.brandStrong }]}>+ Add flat</Text>
            </Pressable>
          </View>

          {units.map((listing) => {
            const rented = listing.status === 'rented';
            const stale = isStale(listing);

            return (
              <View key={listing.id} style={[styles.unit, { backgroundColor: c.surface }]}>
                <Pressable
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
                </Pressable>

                {stale && !rented ? (
                  <Pressable
                    onPress={() => confirmStillAvailable(listing.id)}
                    style={[styles.reconfirm, { backgroundColor: c.surfaceSunken }]}>
                    <Ionicons name="alert-circle-outline" size={15} color={c.danger} />
                    <Text style={[Type.caption, { color: c.danger, flex: 1 }]}>
                      {freshnessLabel(listing)}
                    </Text>
                    <Text style={[Type.caption, { color: c.brandStrong }]}>Still free</Text>
                  </Pressable>
                ) : null}

                <View style={styles.unitActions}>
                  <Pressable
                    onPress={() => setListingStatus(listing.id, rented ? 'available' : 'rented')}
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
                  </Pressable>

                  <Pressable onPress={() => confirmDelete(listing.id, listing.title)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={17} color={c.danger} />
                  </Pressable>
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
  const { owner, signOut } = useStore();

  return (
    <View style={[styles.section, { gap: Space.sm }]}>
      <SectionTitle title="Settings" />

      <View style={[styles.group, { backgroundColor: c.surface, borderColor: c.border }]}>
        <SettingRow icon="notifications-outline" label="Alert notifications" value="On" />
        <Divider />
        <SettingRow icon="map-outline" label="Map data" value="OpenStreetMap" />
        <Divider />
        <SettingRow icon="information-circle-outline" label="Version" value="1.0.0 (1)" />

        {owner ? (
          <>
            <Divider />
            <Pressable
              onPress={() =>
                Alert.alert('Sign out?', 'Your listings stay on this device.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign out', style: 'destructive', onPress: signOut },
                ])
              }
              style={styles.setting}>
              <Ionicons name="log-out-outline" size={19} color={c.danger} />
              <Text style={[Type.body, { color: c.danger, flex: 1 }]}>Sign out</Text>
            </Pressable>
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
