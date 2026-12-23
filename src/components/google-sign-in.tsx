import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { fetchGoogleProfile, googleAuthConfig, type GoogleProfile } from '@/lib/google-auth';
import { t } from '@/lib/i18n';

/**
 * Isolated so `expo-auth-session` — and its native `expo-crypto` dependency —
 * are only ever loaded when Google sign-in is actually configured.
 *
 * Importing the provider at the auth screen's top level meant a missing native
 * module crashed the *entire* screen, taking the working phone login with it.
 * An optional feature must never be able to break a required one.
 */
WebBrowser.maybeCompleteAuthSession();

export function GoogleSignIn({
  onSignedIn,
  onError,
}: {
  onSignedIn: (profile: GoogleProfile) => void;
  onError: (message: string) => void;
}) {
  const c = useTheme();
  const [, response, prompt] = Google.useAuthRequest(googleAuthConfig());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (response?.type !== 'success') return;

    const token = response.authentication?.accessToken;
    if (!token) return;

    // Kicked off asynchronously so the effect body only starts external work
    // rather than driving a render out of it.
    let cancelled = false;

    void (async () => {
      if (cancelled) return;
      setBusy(true);

      try {
        const profile = await fetchGoogleProfile(token);
        if (cancelled) return;

        if (profile) onSignedIn(profile);
        else onError(t('Could not read your Google profile. Use your email instead.'));
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [response, onSignedIn, onError]);

  return (
    <Bouncy
      disabled={busy}
      onPress={() => prompt()}
      style={[styles.button, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Ionicons name="logo-google" size={19} color={c.text} />
      <Text style={[Type.label, { color: c.text }]}>
        {busy ? t('Signing in…') : t('Continue with Google')}
      </Text>
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    minHeight: 54,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
});
