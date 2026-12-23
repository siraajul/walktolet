import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * How much of the bottom of a tab screen the tab bar covers.
 *
 * iOS floats its bar over the content; Android lays the screen out above it,
 * so adding the bar's height there leaves a hole the size of a tab bar.
 */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'ios' ? insets.bottom + 62 : 0;
}
