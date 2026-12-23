import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { PRESS_SCALE, Spring } from '@/constants/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A pressable that answers the finger.
 *
 * Every tappable surface in the app goes through this, which is the point:
 * the feel of an interface comes from every control responding the same way,
 * not from a few showpieces.
 *
 * Haptics are off unless asked for, and fire on commit rather than on touch:
 * a phone that buzzes under every scroll that starts on a card teaches people
 * to turn haptics off, and then the moments that matter are silent too.
 */
export function Bouncy({
  children,
  onPress,
  style,
  scaleTo = PRESS_SCALE,
  haptic = 'none',
  disabled,
  ...rest
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: 'none' | 'select' | 'light' | 'medium';
  disabled?: boolean;
} & Omit<PressableProps, 'style' | 'onPress' | 'children'>) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const press = () => {
    // Fire and forget: a device without a taptic engine must not break a tap.
    if (haptic === 'select') void Haptics.selectionAsync().catch(() => {});
    else if (haptic !== 'none') {
      const { Light, Medium } = Haptics.ImpactFeedbackStyle;
      void Haptics.impactAsync(haptic === 'medium' ? Medium : Light).catch(() => {});
    }
    onPress?.();
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      pressRetentionOffset={16}
      {...rest}
      disabled={disabled}
      onPressIn={() => scale.set(withSpring(scaleTo, Spring.press))}
      onPressOut={() => scale.set(withSpring(1, Spring.press))}
      onPress={press}
      style={[style, animated, disabled ? { opacity: 0.45 } : null]}>
      {children}
    </AnimatedPressable>
  );
}
