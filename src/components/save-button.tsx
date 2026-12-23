import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Alert, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Radius, Shadow, useTheme } from '@/constants/design';
import { Spring, Timing } from '@/constants/motion';
import { useStore } from '@/lib/store';
import { t } from '@/lib/i18n';

/**
 * Star toggle for shortlisting a flat.
 *
 * Renters compare — nobody takes the first flat they walk past. Without a
 * shortlist the only way to hold a candidate is a screenshot or a phone call,
 * and the call is the expensive one for both sides.
 *
 * This is the app's signature interaction, so it gets the loudest motion in
 * the app: the star overshoots, six sparks fly out, and the phone taps back.
 * The whole thing is deliberately asymmetric — saving celebrates, unsaving is
 * a quiet shrink. Rewarding both would make the reward meaningless.
 *
 * The list belongs to an account, so a star has to prompt for sign-in. It
 * offers rather than redirecting: someone tapping a star is still browsing,
 * and a sign-up form loses both the flat and, usually, the session.
 */

/** Sparks fly on even angles so the burst reads as a star, not a scatter. */
const SPARKS = [0, 60, 120, 180, 240, 300];
const SPARK_DISTANCE = 22;

export function SaveButton({
  listingId,
  size = 20,
  variant = 'overlay',
  style,
}: {
  listingId: string;
  size?: number;
  /** `overlay` floats on a photo; `plain` sits on an opaque surface. */
  variant?: 'overlay' | 'plain';
  style?: ViewStyle;
}) {
  const c = useTheme();
  const router = useRouter();
  const { account, isSaved, toggleSaved } = useStore();

  const saved = isSaved(listingId);
  /**
   * Set when a signed-out tap sent someone to sign in. The whole point of the
   * tap was to save this flat; without remembering it they come back to an
   * empty star and have to find and tap it again.
   *
   * A ref rather than state: nothing renders differently while it is set, and
   * state here would mean an extra render pass on the way back from auth.
   */
  const pending = useRef(false);

  const scale = useSharedValue(1);
  const burst = useSharedValue(0);

  const celebrate = () => {
    // Overshoot then settle. The dip first makes the pop read as a release
    // rather than a jump.
    scale.set(
      withSequence(withTiming(0.8, Timing.instant), withSpring(1.25, Spring.pop), withSpring(1, Spring.enter))
    );

    burst.set(0);
    burst.set(withDelay(60, withTiming(1, { duration: 420 })));

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  // Catches the case where the star changes without this button being the
  // cause — unsaving from the account screen while the card is on screen.
  useEffect(() => {
    scale.set(withSpring(1, Spring.settle));
  }, [saved, scale]);

  // Finish the save the moment an account exists.
  useEffect(() => {
    if (!pending.current || !account) return;

    pending.current = false;
    if (!saved) {
      celebrate();
      void toggleSaved(listingId);
    }
    // Runs on the arrival of an account, not on every change to the saved set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  const starStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const press = () => {
    if (!account) {
      Alert.alert(t('Save this flat?'), t('Your saved flats and area alerts live in your account.'), [
        { text: t('Not now'), style: 'cancel' },
        {
          text: t('Sign in'),
          onPress: () => {
            pending.current = true;
            router.push('/auth');
          },
        },
      ]);
      return;
    }

    if (saved) {
      scale.set(withSequence(withTiming(0.85, Timing.instant), withSpring(1, Spring.enter)));
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } else {
      celebrate();
    }

    void toggleSaved(listingId);
  };

  return (
    <View style={[styles.wrap, style]} pointerEvents="box-none">
      {SPARKS.map((angle) => (
        <Spark key={angle} angle={angle} progress={burst} color={c.brand} />
      ))}

      <Pressable
        onPress={press}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityState={{ selected: saved }}
        accessibilityLabel={saved ? t('Remove from saved') : t('Save this flat')}
        style={[
          styles.button,
          variant === 'overlay' ? Shadow.card : null,
          {
            width: size + 22,
            height: size + 22,
            backgroundColor: variant === 'overlay' ? c.surface : 'transparent',
          },
        ]}>
        <Animated.View style={starStyle}>
          <Ionicons
            name={saved ? 'star' : 'star-outline'}
            size={size}
            // Yellow only once it means something. An always-gold star reads as
            // a rating of the flat rather than a control the renter owns.
            color={saved ? c.brand : c.text}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** One spark: flies outward, fades, and shrinks as it goes. */
function Spark({
  angle,
  progress,
  color,
}: {
  angle: number;
  progress: SharedValue<number>;
  color: string;
}) {
  const radians = (angle * Math.PI) / 180;

  const animated = useAnimatedStyle(() => {
    const travel = progress.get() * SPARK_DISTANCE;

    return {
      opacity: progress.get() === 0 ? 0 : 1 - progress.get(),
      transform: [
        { translateX: Math.cos(radians) * travel },
        { translateY: Math.sin(radians) * travel },
        { scale: 1 - progress.get() * 0.6 },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.spark, { backgroundColor: color }, animated]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  button: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spark: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: Radius.pill,
  },
});
