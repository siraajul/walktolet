import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { OnlyHere } from '@/components/only-here';
import { Screen } from '@/components/screen';
import { Button, type IconName, Notice } from '@/components/ui/kit';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { useCommunity } from '@/lib/community';
import { callOwner } from '@/lib/directions';
import { type Flatmate, type Match, matchFlatmates, type Reason, SAMPLE_FLATMATES } from '@/lib/flatmates';
import { msg, t, taka } from '@/lib/i18n';
import { placeName } from '@/lib/places';

/** Said both ways round, so a reason reads right whether it matches or not. */
const REASON: Record<Reason, { yes: string; no: string }> = {
  rent: { yes: msg('Rent fits'), no: msg('Rent is over budget') },
  area: { yes: msg('Same part of town'), no: msg('Another part of town') },
  smoking: { yes: msg('Agree on smoking'), no: msg('Differ on smoking') },
  hours: { yes: msg('Same hours'), no: msg('Different hours') },
  meals: { yes: msg('Eat the same way'), no: msg('Eat separately') },
};

export default function FlatmatesScreen() {
  const c = useTheme();
  const router = useRouter();
  const { me, setMe } = useCommunity();

  if (!me) {
    return (
      <Screen
        title={t('Find a flatmate')}
        body={t('For mess seats and shared flats. Answer a few questions and see who fits.')}>
        <Choice
          icon="search"
          title={t('I need a seat')}
          body={t('See seats that fit your budget, area and habits')}
          onPress={() => router.push('/flatmate?kind=person')}
        />
        <Choice
          icon="bed"
          title={t('I have a seat')}
          body={t('See people looking for one like yours')}
          onPress={() => router.push('/flatmate?kind=seat')}
        />
      </Screen>
    );
  }

  // Development only. A release with no server has nobody to show, and says so.
  const others = __DEV__ ? SAMPLE_FLATMATES : [];
  const matches = matchFlatmates(me, others);

  return (
    <Screen title={me.kind === 'person' ? t('Seats for you') : t('People for your seat')}>
      <View style={[styles.mine, { backgroundColor: c.surface }]}>
        <View style={{ flex: 1 }}>
          <Text style={[Type.label, { color: c.text }]}>
            {me.kind === 'person'
              ? t('Up to {rent} around {area}', { rent: taka(me.rent), area: placeName(me.area) })
              : t('Your seat, {rent} in {area}', { rent: taka(me.rent), area: placeName(me.area) })}
          </Text>
          <Text style={[Type.caption, { color: c.textMuted }]}>{habits(me)}</Text>
        </View>
        <Bouncy
          onPress={() => router.push(`/flatmate?kind=${me.kind}`)}
          accessibilityLabel={t('Change your answers')}
          style={styles.edit}>
          <Ionicons name="pencil" size={19} color={c.text} />
        </Bouncy>
      </View>

      {matches.length && __DEV__ ? (
        <Notice icon="flask" tone="brand">
          {t('These are made-up people, to show how matching works.')}
        </Notice>
      ) : (
        <OnlyHere />
      )}

      {matches.map((match) => (
        <MateCard key={match.mate.id} match={match} />
      ))}
      {matches.length ? null : (
        <Text style={[Type.body, { color: c.textMuted }]}>{t('Nobody to show yet.')}</Text>
      )}

      <Button
        label={t('Remove my answers')}
        variant="plain"
        onPress={() =>
          Alert.alert(t('Remove your answers?'), t('You can start again any time.'), [
            { text: t('Keep them'), style: 'cancel' },
            { text: t('Remove'), style: 'destructive', onPress: () => setMe(null) },
          ])
        }
      />
    </Screen>
  );
}

function habits(mate: Flatmate): string {
  return [
    mate.gender === 'men' ? t('For men') : t('For women'),
    mate.smoking ? t('Smoking is fine') : t('No smoking'),
    mate.hours === 'early' ? t('Early nights') : t('Late nights'),
    mate.meals === 'shared' ? t('Shared meals') : t('Own meals'),
  ].join(' · ');
}

function MateCard({ match: { mate, score, of, agrees, differs } }: { match: Match }) {
  const c = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.surface }]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={[Type.price, { color: c.text }]}>
            {mate.kind === 'seat'
              ? t('{rent} a month', { rent: taka(mate.rent) })
              : t('Up to {rent}', { rent: taka(mate.rent) })}
          </Text>
          <Text style={[Type.body, { color: c.textMuted }]}>
            {mate.name}, {placeName(mate.area)}
          </Text>
        </View>
        <View style={[styles.score, { backgroundColor: score >= 4 ? c.goodSoft : c.surfaceSunken }]}>
          <Text style={[Type.label, { color: score >= 4 ? c.good : c.text }]}>
            {t('{score} of {of} match', { score, of })}
          </Text>
        </View>
      </View>
      <View style={{ gap: 6 }}>
        {agrees.map((reason) => (
          <Line key={reason} icon="checkmark" color={c.good} text={t(REASON[reason].yes)} />
        ))}
        {differs.map((reason) => (
          <Line key={reason} icon="close" color={c.textMuted} text={t(REASON[reason].no)} />
        ))}
      </View>
      <Button
        label={t('Call {name}', { name: mate.name })}
        icon="call"
        variant="quiet"
        onPress={() => void callOwner(mate.contact)}
      />
    </View>
  );
}

function Line({ icon, color, text }: { icon: IconName; color: string; text: string }) {
  const c = useTheme();
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={17} color={color} />
      <Text style={[Type.body, { color: icon === 'close' ? c.textMuted : c.text }]}>{text}</Text>
    </View>
  );
}

function Choice({
  icon,
  title,
  body,
  onPress,
}: {
  icon: IconName;
  title: string;
  body: string;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Bouncy onPress={onPress} style={[styles.choice, { backgroundColor: c.surface }]}>
      <View style={[styles.choiceIcon, { backgroundColor: c.brand }]}>
        <Ionicons name={icon} size={22} color={c.onBrand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[Type.title, { color: c.text }]}>{title}</Text>
        <Text style={[Type.caption, { color: c.textMuted }]}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  mine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    padding: Space.lg,
    paddingRight: Space.sm,
    borderRadius: Radius.lg,
  },
  edit: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  card: { padding: Space.lg, gap: Space.lg, borderRadius: Radius.lg },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Space.md },
  score: { paddingHorizontal: Space.md, paddingVertical: 5, borderRadius: Radius.pill },
  line: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.lg,
  },
  choiceIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
