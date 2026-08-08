import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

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
    progress.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );
  }, [progress]);

  return progress;
}

export function SkeletonBlock({ style }: { style?: ViewStyle }) {
  const c = useTheme();
  const progress = useShimmer();

  const animated = useAnimatedStyle(() => ({ opacity: 0.35 + progress.value * 0.4 }));

  return (
    <Animated.View style={[{ backgroundColor: c.surfaceSunken }, style, animated]} />
  );
}

/** A stand-in for one listing card, matching the real card's footprint. */
export function SkeletonCard({ width }: { width: number }) {
  const c = useTheme();

  return (
    <View style={[styles.card, Shadow.card, { width, backgroundColor: c.surface }]}>
      <SkeletonBlock style={styles.image} />
      <View style={styles.body}>
        <SkeletonBlock style={styles.price} />
        <SkeletonBlock style={styles.title} />
        <SkeletonBlock style={styles.meta} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, overflow: 'hidden' },
  image: { height: 104, width: '100%' },
  body: { padding: Space.md, gap: Space.sm },
  price: { height: 18, width: '55%', borderRadius: Radius.sm },
  title: { height: 13, width: '80%', borderRadius: Radius.sm },
  meta: { height: 11, width: '65%', borderRadius: Radius.sm },
});
