import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Shadow, type ThemeColors, Type } from '@/constants/design';
import { formatRentShort } from '@/lib/listings';
import type { Sign } from '@/lib/signs';

/**
 * A photographed board on the map. White with a camera, so it never passes
 * for a flat whose owner has put it up and promised it is free.
 */
export function SignPin({ sign, colors }: { sign: Sign; colors: ThemeColors }) {
  return (
    <View style={styles.room} collapsable={false}>
      <View style={[styles.board, Shadow.card, { backgroundColor: colors.surface, borderColor: colors.text }]}>
        <Ionicons name="camera" size={14} color={colors.text} />
        {sign.rent ? (
          <Text style={[Type.label, { color: colors.text }]}>{formatRentShort(sign.rent)}</Text>
        ) : null}
      </View>
      <View style={[styles.post, { backgroundColor: colors.text }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  room: { alignItems: 'center', paddingHorizontal: 10, paddingTop: 10 },
  board: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 9,
    borderRadius: 8,
    borderWidth: 2,
  },
  post: { width: 3, height: 10 },
});
