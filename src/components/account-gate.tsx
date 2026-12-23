import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HangingSign } from '@/components/hanging-sign';
import { Button, IconButton } from '@/components/ui/kit';
import { Space, Type, useTheme } from '@/constants/design';
import { t } from '@/lib/i18n';

/** Shown in place of something that has to belong to a person. */
export function AccountGate({ sign, title, body }: { sign: string; title: string; body: string }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: c.canvas, paddingTop: insets.top + Space.sm, paddingBottom: insets.bottom + Space.lg },
      ]}>
      <IconButton icon="arrow-back" label={t('Back')} onPress={() => router.back()} />
      <View style={styles.middle}>
        <HangingSign width={226} cord={74} tone="brand">
          <Text style={[Type.title, { color: c.onBrand }]}>{sign}</Text>
        </HangingSign>
        <View style={{ gap: Space.sm }}>
          <Text style={[Type.display, styles.center, { color: c.text }]}>{title}</Text>
          <Text style={[Type.body, styles.center, { color: c.textMuted }]}>{body}</Text>
        </View>
      </View>
      {/* push, not replace: this screen keeps what it was opened with, so
          signing in comes back to the same place on the map. */}
      <Button label={t('Create a free account or sign in')} onPress={() => router.push('/auth')} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: Space.xl },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.xl },
  center: { textAlign: 'center' },
});
