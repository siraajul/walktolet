import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, type IconName } from '@/components/ui/kit';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { reportsFor, type Score, summarise, type Topic } from '@/lib/buildings';
import { SHARED, useCommunity } from '@/lib/community';
import { msg, plural, t } from '@/lib/i18n';

export const TOPIC: Record<Topic, { icon: IconName; label: string; answers: Record<Score, string> }> = {
  water: {
    icon: 'water',
    label: msg('Water'),
    answers: { 2: msg('Always there'), 1: msg('Sometimes out'), 0: msg('Often out') },
  },
  gas: {
    icon: 'flame',
    label: msg('Gas'),
    answers: { 2: msg('Always there'), 1: msg('Sometimes out'), 0: msg('Often out') },
  },
  power: {
    icon: 'flash',
    label: msg('Electricity'),
    answers: { 2: msg('Rarely cut'), 1: msg('Sometimes cut'), 0: msg('Often cut') },
  },
  flooding: {
    icon: 'rainy',
    label: msg('When it rains'),
    answers: { 2: msg('Stays dry'), 1: msg('Some water'), 0: msg('It floods') },
  },
  landlord: {
    icon: 'key',
    label: msg('Landlord'),
    answers: { 2: msg('Easy to deal with'), 1: msg('It depends'), 0: msg('Hard to deal with') },
  },
};

/** What past tenants say, or an invitation to be the first. */
export function BuildingReports({ lat, lng }: { lat: number; lng: number }) {
  const c = useTheme();
  const router = useRouter();
  const { reports } = useCommunity();
  const here = reportsFor(reports, { lat, lng });
  const topics = summarise(here);
  const tone: Record<Score, string> = { 2: c.good, 1: c.text, 0: c.danger };

  return (
    <View style={{ gap: Space.md }}>
      <View>
        <Text style={[Type.title, { color: c.text }]}>{t('Living in this building')}</Text>
        <Text style={[Type.caption, { color: c.textMuted }]}>
          {!here.length
            ? t('Nobody has said yet. Water, gas, power cuts, flooding, the landlord.')
            : SHARED
              ? plural(here.length, 'From {n} person who lived here', 'From {n} people who lived here')
              : t('From you. Saved on this phone only for now.')}
        </Text>
      </View>
      {topics.length ? (
        <View style={[styles.list, { backgroundColor: c.surface }]}>
          {topics.map(({ topic, score }, index) => (
            <View
              key={topic}
              accessible
              style={[styles.row, index ? { borderTopWidth: 1, borderTopColor: c.border } : null]}>
              <Ionicons name={TOPIC[topic].icon} size={19} color={c.text} />
              <Text style={[Type.body, { color: c.text, flex: 1 }]}>{t(TOPIC[topic].label)}</Text>
              <Text style={[Type.label, { color: tone[score] }]}>{t(TOPIC[topic].answers[score])}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Button
        label={t('I’ve lived here')}
        icon="create"
        variant="quiet"
        onPress={() => router.push({ pathname: '/report', params: { lat, lng } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: Radius.lg, paddingHorizontal: Space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 50 },
});
