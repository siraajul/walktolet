import { useEffect } from 'react';
import type { TextStyle } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { TextInput } from 'react-native';

import { Timing } from '@/constants/motion';
import { getLanguage, taka } from '@/lib/i18n';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

/**
 * A number that counts up to its value.
 *
 * Used for the move-in total — the figure that actually decides whether a
 * renter can take a flat, and the one classifieds never print. Counting draws
 * the eye to it instead of letting it sit there as one more row of text, and
 * the climb makes the size of the number felt rather than just read.
 *
 * It renders through a read-only TextInput rather than a Text because only
 * TextInput exposes an animatable text prop. Updating a Text would mean a
 * setState per frame, dragging the JavaScript thread through sixty renders a
 * second for a label — this stays entirely on the UI thread.
 */
export function CountUp({
  value,
  prefix = '',
  style,
  delay = 0,
}: {
  value: number;
  prefix?: string;
  style?: TextStyle | TextStyle[];
  delay?: number;
}) {
  const progress = useSharedValue(0);
  const bangla = getLanguage() === 'bn';

  useEffect(() => {
    progress.set(0);
    progress.set(withDelay(delay, withTiming(value, Timing.slow)));
  }, [value, delay, progress]);

  const animatedProps = useAnimatedProps(() => {
    const current = Math.round(progress.get());

    // toLocaleString is not available on the UI thread, so the thousands
    // separators are inserted by hand. Bangla groups in lakhs and has its own numerals.
    let grouped = String(current).replace(
      bangla ? /\B(?=(\d{2})*\d{3}$)/g : /\B(?=(\d{3})+(?!\d))/g,
      ','
    );
    if (bangla) {
      // A callback here would belong to the other thread, so this is a loop.
      const latin = grouped;
      grouped = '';
      for (let i = 0; i < latin.length; i++) {
        grouped += latin[i] === ',' ? ',' : String.fromCharCode(latin.charCodeAt(i) + 0x9b6);
      }
    }

    return { text: `${prefix}${grouped}`, defaultValue: `${prefix}${grouped}` };
  });

  return (
    <AnimatedTextInput
      editable={false}
      // Announced as static text: a form field is the wrong thing for a screen
      // reader to find here.
      accessibilityRole="text"
      accessibilityLabel={taka(value)}
      underlineColorAndroid="transparent"
      style={[{ padding: 0 }, style]}
      animatedProps={animatedProps}
    />
  );
}
