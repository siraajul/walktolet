import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OnlyHere } from '@/components/only-here';
import { Screen } from '@/components/screen';
import { Button, Chip, Field, Segmented } from '@/components/ui/kit';
import { Space, Type, useTheme } from '@/constants/design';
import { AREAS } from '@/lib/areas';
import { useCommunity } from '@/lib/community';
import type { Flatmate } from '@/lib/flatmates';
import { t } from '@/lib/i18n';
import { placeName } from '@/lib/places';
import { mobileNumber } from '@/lib/signs';
import { useStore } from '@/lib/store';
import { digitsOf, MAX_RENT, MIN_RENT } from '@/lib/validate-listing';

/** The questions two people sharing a kitchen wish they had asked. */
export default function FlatmateScreen() {
  const c = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const { account } = useStore();
  const { me, setMe } = useCommunity();
  const kind: Flatmate['kind'] = params.kind === 'seat' ? 'seat' : 'person';

  const [gender, setGender] = useState(me?.gender ?? null);
  const [areaName, setAreaName] = useState(me?.area ?? '');
  const [rent, setRent] = useState(me ? String(me.rent) : '');
  const [smoking, setSmoking] = useState(me?.smoking ?? false);
  const [hours, setHours] = useState<Flatmate['hours']>(me?.hours ?? 'early');
  const [meals, setMeals] = useState<Flatmate['meals']>(me?.meals ?? 'shared');
  const [name, setName] = useState(me?.name ?? account?.name ?? '');
  const [contact, setContact] = useState(me?.contact ?? account?.phone ?? '');
  const [tried, setTried] = useState(false);

  const amount = Number(digitsOf(rent));
  const area = AREAS.find((option) => option.name === areaName);
  const number = mobileNumber(contact);
  const found: Partial<Record<'gender' | 'area' | 'rent' | 'name' | 'contact', string>> = {};
  if (!gender) found.gender = t('Choose one, so you only see seats you can take.');
  if (!area) found.area = t('Choose an area.');
  if (amount < MIN_RENT || amount > MAX_RENT) found.rent = t('Check the amount.');
  if (!name.trim()) found.name = t('Enter your name.');
  if (!number) found.contact = t('Enter an 11-digit mobile number.');
  // Judged as they type, but only once they have tried to go on.
  const errors = tried ? found : {};

  const save = () => {
    setTried(true);
    if (!gender || !area || !number || Object.keys(found).length) return;

    setMe({
      kind,
      gender,
      area: area.name,
      lat: area.lat,
      lng: area.lng,
      rent: amount,
      smoking,
      hours,
      meals,
      name: name.trim(),
      contact: number,
    });
    router.back();
  };

  const problem = (text?: string) =>
    text ? (
      <Text style={[Type.caption, { color: c.danger }]} accessibilityLiveRegion="polite">
        {text}
      </Text>
    ) : null;

  return (
    <Screen
      title={kind === 'person' ? t('What are you looking for?') : t('About your seat')}
      footer={<Button label={t('See who fits')} onPress={save} />}>
      <Question label={kind === 'person' ? t('I am') : t('The seat is for')}>
        <View style={styles.chips}>
          <Chip
            label={kind === 'person' ? t('A man') : t('Men')}
            active={gender === 'men'}
            onPress={() => setGender('men')}
          />
          <Chip
            label={kind === 'person' ? t('A woman') : t('Women')}
            active={gender === 'women'}
            onPress={() => setGender('women')}
          />
        </View>
        {problem(errors.gender)}
      </Question>
      <Question label={t('Area')}>
        <View style={styles.chips}>
          {AREAS.map((option) => (
            <Chip
              key={option.name}
              label={placeName(option.name)}
              active={areaName === option.name}
              onPress={() => setAreaName(option.name)}
            />
          ))}
        </View>
        {problem(errors.area)}
      </Question>
      <Field
        label={kind === 'person' ? t('Most you can pay a month') : t('Rent for the seat, a month')}
        value={rent}
        onChangeText={setRent}
        error={errors.rent}
        placeholder="6000"
        keyboardType="number-pad"
        maxLength={6}
      />
      <Question label={t('Smoking')}>
        <Segmented
          value={smoking ? 'yes' : 'no'}
          onChange={(next) => setSmoking(next === 'yes')}
          options={[
            { key: 'no', label: t('No smoking') },
            { key: 'yes', label: t('It’s fine') },
          ]}
        />
      </Question>
      <Question label={t('Nights')}>
        <Segmented
          value={hours}
          onChange={setHours}
          options={[
            { key: 'early', label: t('Early nights') },
            { key: 'late', label: t('Late nights') },
          ]}
        />
      </Question>
      <Question label={t('Food')}>
        <Segmented
          value={meals}
          onChange={setMeals}
          options={[
            { key: 'shared', label: t('Shared meals') },
            { key: 'own', label: t('Own meals') },
          ]}
        />
      </Question>
      <Field label={t('Your name')} value={name} onChangeText={setName} error={errors.name} maxLength={40} />
      <Field
        label={t('Mobile number')}
        value={contact}
        onChangeText={setContact}
        error={errors.contact}
        placeholder="01XXXXXXXXX"
        keyboardType="phone-pad"
        maxLength={20}
      />
      <OnlyHere />
    </Screen>
  );
}

function Question({ label, children }: { label: string; children: React.ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ gap: Space.sm }}>
      <Text style={[Type.label, { color: c.text }]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm } });
