import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, StyleSheet, type ViewStyle } from 'react-native';

import { Radius, Shadow, useTheme } from '@/constants/design';
import { useStore } from '@/lib/store';

/**
 * Star toggle for shortlisting a flat.
 *
 * Renters compare — nobody takes the first flat they walk past. Without a
 * shortlist the only way to hold a candidate is a screenshot or a phone call,
 * and the call is the expensive one for both sides.
 *
 * The list belongs to an account rather than the handset, so a star has to
 * prompt for sign-in. It offers instead of redirecting: someone tapping a star
 * is still browsing, and throwing them into a sign-up form loses both the flat
 * they were looking at and, usually, the session.
 */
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

  const press = () => {
    if (!account) {
      Alert.alert('Save this flat?', 'Your saved flats and area alerts live in your account.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Sign in', onPress: () => router.push('/auth') },
      ]);
      return;
    }

    toggleSaved(listingId);
  };

  return (
    <Pressable
      onPress={press}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Remove from saved' : 'Save this flat'}
      style={({ pressed }) => [
        styles.button,
        variant === 'overlay' ? Shadow.card : null,
        {
          width: size + 18,
          height: size + 18,
          backgroundColor: variant === 'overlay' ? c.surface : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
        style,
      ]}>
      <Ionicons
        name={saved ? 'star' : 'star-outline'}
        size={size}
        // Amber only once it means something. An always-gold star reads as a
        // rating of the flat rather than a control the renter owns.
        color={saved ? c.accent : c.textMuted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
