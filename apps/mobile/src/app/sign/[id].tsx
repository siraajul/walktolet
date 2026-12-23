import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { TenantTag } from '@/components/listing-card';
import { OnlyHere } from '@/components/only-here';
import { Screen } from '@/components/screen';
import { Button, Notice } from '@/components/ui/kit';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { signPhotoUri, useCommunity } from '@/lib/community';
import { callOwner, openDirections } from '@/lib/directions';
import { plural, shortDate, t, taka } from '@/lib/i18n';
import { placeName } from '@/lib/places';

/**
 * A photographed board. The photo is the evidence, so it leads; what was read
 * off it follows, and nothing here claims the flat is still free.
 */
export default function SignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const router = useRouter();
  const { signs, removeSign } = useCommunity();
  const sign = signs.find((candidate) => candidate.id === id);

  if (!sign) {
    return (
      <Screen
        title={t('This board came down')}
        body={t('It was gone or wrong, so it’s off the map.')}
        footer={<Button label={t('Back to the map')} onPress={() => router.navigate('/(tabs)')} />}>
        {null}
      </Screen>
    );
  }

  const takeDown = () =>
    Alert.alert(t('Take it off the map?'), t('Do this if the board is gone, or the number is wrong.'), [
      { text: t('Keep it'), style: 'cancel' },
      {
        text: t('Take it down'),
        style: 'destructive',
        onPress: () => {
          router.back();
          removeSign(sign.id);
        },
      },
    ]);

  const claim = () =>
    Alert.alert(
      t('Is this your flat?'),
      t('Go on only if you put this board up. We’ll fill in the listing from it, and take the photo down once yours is live.'),
      [
        { text: t('Not mine'), style: 'cancel' },
        { text: t('It’s mine'), onPress: () => router.push({ pathname: '/post', params: { sign: sign.id } }) },
      ]
    );

  return (
    <Screen
      title={sign.rent ? t('{rent} a month', { rent: taka(sign.rent) }) : t('Rent not on the board')}
      body={
        sign.beds
          ? `${placeName(sign.area)} · ${plural(sign.beds, '{n} bed', '{n} beds')}`
          : placeName(sign.area)
      }
      footer={
        <View style={styles.actions}>
          <Button
            label={t('Walk there')}
            icon="walk"
            variant="quiet"
            onPress={() => void openDirections(sign.lat, sign.lng)}
            style={styles.action}
          />
          <Button
            label={t('Call')}
            icon="call"
            onPress={() => void callOwner(sign.contact)}
            style={styles.action}
          />
        </View>
      }>
      <Image
        source={{ uri: signPhotoUri(sign) }}
        style={styles.photo}
        contentFit="cover"
        accessibilityLabel={t('Photo of the board')}
      />
      <View style={styles.facts}>
        <Text style={[Type.price, { color: c.text }]} selectable>
          {sign.contact}
        </Text>
        {sign.tenantType === 'any' ? null : <TenantTag type={sign.tenantType} />}
      </View>
      <Notice icon="camera">
        {t('Photographed {date}. The owner hasn’t confirmed it, so call before you travel.', {
          date: shortDate(new Date(sign.spottedAt)),
        })}
      </Notice>
      <OnlyHere />
      <View style={{ gap: Space.sm }}>
        <Button label={t('It’s gone, or it’s wrong')} variant="quiet" onPress={takeDown} />
        <Button label={t('This is my flat')} variant="plain" onPress={claim} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 300, borderRadius: Radius.lg },
  facts: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: Space.sm },
  action: { flex: 1, paddingHorizontal: Space.md },
});
