import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { PinPicker } from '@/components/pin-picker';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/kit';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { HUBS } from '@/lib/anchor';
import { useCommunity } from '@/lib/community';
import { msg, t } from '@/lib/i18n';
import type { Place } from '@/lib/listings';
import { placeName } from '@/lib/places';
import { useStore } from '@/lib/store';

const MINE = msg('My place');

/** One place someone travels to most days. Every flat is then measured from it. */
export default function AnchorScreen() {
  const c = useTheme();
  const router = useRouter();
  const { anchor, setAnchor } = useCommunity();
  const { filters, setFilters } = useStore();
  const [placing, setPlacing] = useState(false);

  const choose = (place: Place) => {
    setAnchor(place);
    // Picking a place is asking for flats near it, so start with a limit.
    if (filters.withinKm === null) setFilters({ withinKm: 5 });
    router.back();
  };

  if (placing) {
    return (
      <PinPicker
        initial={anchor?.label === MINE ? [anchor.lng, anchor.lat] : null}
        onBack={() => setPlacing(false)}
        onConfirm={([lng, lat]) => choose({ label: MINE, lat, lng })}
      />
    );
  }

  return (
    <Screen
      title={t('Where do you go every day?')}
      body={t('We’ll show how far each flat is from there. It stays on this phone.')}
      footer={
        anchor ? (
          <Button
            label={t('Stop measuring from {place}', { place: placeName(anchor.label) })}
            variant="plain"
            onPress={() => {
              setAnchor(null);
              setFilters({ withinKm: null });
              router.back();
            }}
          />
        ) : null
      }>
      <Button label={t('Place it on the map')} icon="location" onPress={() => setPlacing(true)} />
      <View style={[styles.list, { backgroundColor: c.surface }]}>
        {HUBS.map((hub, index) => (
          <Bouncy
            key={hub.label}
            onPress={() => choose({ label: hub.label, lat: hub.lat, lng: hub.lng })}
            scaleTo={0.99}
            haptic="select"
            accessibilityState={{ selected: anchor?.label === hub.label }}
            style={[
              styles.row,
              index === HUBS.length - 1 ? null : { borderBottomWidth: 1, borderBottomColor: c.border },
            ]}>
            <Text style={[Type.body, { color: c.text, flex: 1 }]}>{placeName(hub.label)}</Text>
            {anchor?.label === hub.label ? (
              <Ionicons name="checkmark-circle" size={22} color={c.brandStrong} />
            ) : null}
          </Bouncy>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: Radius.lg, paddingHorizontal: Space.lg },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 54 },
});
