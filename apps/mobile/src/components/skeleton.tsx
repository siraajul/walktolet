import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { CARD_HEIGHT } from '@/components/listing-card';
import { Radius, Space, Shadow, useTheme } from '@/constants/design';

/**
 * Placeholder shapes shown while listings are loading.
 *
 * The alternative was an empty map, which is the worst possible answer to
 * "which flats are near me" — indistinguishable from *there are none here*,
 * and there is no way for the renter to tell that apart from a slow
 * connection. Shapes in the layout the cards will occupy say "coming", and
 * they say it in the shape of the answer.
 *
 * The sweep is deliberately slow. A fast shimmer reads as urgency, which is
 * the wrong signal for a wait — it makes the wait feel longer, not shorter.
 */
function useShimmer() {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withRepeat(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        -1,
        true
      )
    );
  }, [progress]);

  return progress;
}

export function SkeletonBlock({ style }: { style?: ViewStyle }) {
  const c = useTheme();
  const progress = useShimmer();

  const animated = useAnimatedStyle(() => ({ opacity: 0.35 + progress.get() * 0.4 }));

  return (
    <Animated.View style={[{ backgroundColor: c.surfaceSunken }, style, animated]} />
  );
}

/** A stand-in for one listing card, matching the real card's footprint. */
export function SkeletonCard({ width }: { width: number }) {
  const c = useTheme();

  return (
    <View style={[styles.card, Shadow.card, { width, backgroundColor: c.surface }]}>
      <SkeletonBlock style={styles.photo} />
      <View style={styles.body}>
        <SkeletonBlock style={styles.price} />
        <SkeletonBlock style={styles.title} />
        <SkeletonBlock style={styles.meta} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { height: CARD_HEIGHT, flexDirection: 'row', borderRadius: Radius.lg, overflow: 'hidden' },
  photo: { width: 114 },
  body: { flex: 1, padding: Space.md, gap: Space.sm },
  price: { height: 20, width: '65%', borderRadius: Radius.sm },
  title: { height: 14, width: '50%', borderRadius: Radius.sm },
  meta: { height: 12, width: '85%', borderRadius: Radius.sm },
});
