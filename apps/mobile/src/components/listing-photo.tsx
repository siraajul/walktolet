import type { Flat } from '@walktolet/core/api';
import { Image } from 'expo-image';
import { StyleSheet, View, type ImageStyle, type ViewStyle } from 'react-native';

import { Facade } from '@/components/facade';
import { t } from '@/lib/i18n';

/** An owner's photo, or a drawing of a building when there is none. */
export function ListingPhoto({
  listing,
  style,
  /** Lists want the small object; a full-bleed hero wants the large one. */
  size = 'thumb',
}: {
  listing: Flat;
  style?: ViewStyle;
  size?: 'thumb' | 'full';
}) {
  const { photo } = listing;

  if (photo) {
    return (
      <Image
        source={{ uri: photo[size] }}
        // Callers only ever pass layout (size, radius); the two style types
        // disagree on `overflow` alone, which none of them set.
        style={[styles.wrap as ImageStyle, style as ImageStyle]}
        contentFit="cover"
        transition={180}
        accessibilityLabel={t('Photo of {title}', { title: listing.title })}
      />
    );
  }

  return (
    <View style={[styles.wrap, style]} accessible={false}>
      <Facade id={listing.id} />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { overflow: 'hidden' } });
