import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { PRESS_SCALE, Spring } from '@/constants/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A pressable that answers the finger.
 *
 * Every tappable surface in the app goes through this, which is the point:
 * the feel of an interface comes from every control responding the same way,
 * not from a few showpieces. Opacity alone — the React Native default — reads
 * as a screen dimming. Scale reads as an object being pushed.
 *
 * The press-in spring is driven on the UI thread, so it stays smooth while
 * JavaScript is busy doing whatever the press asked for.
 */
export function Bouncy({
  children,
  onPress,
  style,
  scaleTo = PRESS_SCALE,
  haptic = 'light',
  disabled,
  ...rest
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  /** `none` for anything pressed repeatedly — constant buzzing is worse than silence. */
  haptic?: 'none' | 'light' | 'medium' | 'success';
  disabled?: boolean;
} & Omit<PressableProps, 'style' | 'onPress' | 'children'>) {
  const scale = useSharedValue(1);

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const fire = () => {
    if (haptic === 'none') return;

    // Fire and forget: a device without a taptic engine must not break a tap.
    if (haptic === 'success') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return;
    }

    void Haptics.impactAsync(
      haptic === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
    ).catch(() => {});
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      // Assigning to `.value` is the Reanimated API. The React Compiler treats
      // the object from useSharedValue as immutable, but these run in event
      // handlers rather than during render — exactly where Reanimated wants
      // them — so the rule is suppressed at each call site.
      onPressIn={() => {
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(scaleTo, Spring.press);
        fire();
      }}
      onPressOut={() => {
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(1, Spring.enter);
      }}
      onPress={onPress}
      style={[style, animated, disabled ? { opacity: 0.5 } : null]}>
      {children}
    </AnimatedPressable>
  );
}
