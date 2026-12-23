import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { Platform, useColorScheme } from 'react-native';

import { Theme, Type } from '@/constants/design';
import { t } from '@/lib/i18n';

/** The platform's own tab bar, with its own symbols: filled when selected. */
export default function AppTabs() {
  const c = Theme[useColorScheme() === 'dark' ? 'dark' : 'light'];

  return (
    <NativeTabs
      backgroundColor={c.surface}
      indicatorColor={c.brand}
      tintColor={c.brandStrong}
      // Android sits the selected icon on a yellow pill; iOS has no pill.
      iconColor={{
        default: c.textMuted,
        selected: Platform.OS === 'android' ? c.onBrand : c.brandStrong,
      }}
      labelStyle={{
        default: { color: c.textMuted, fontFamily: Type.body.fontFamily },
        selected: { color: c.text, fontFamily: Type.label.fontFamily },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('Map')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="nearby">
        <NativeTabs.Trigger.Label>{t('Nearby')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="figure.walk" md="directions_walk" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>{t('You')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
