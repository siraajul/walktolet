import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { googleAuthConfig } from '@/lib/google-auth';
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
  onToken,
}: {
  /** What Google handed back. The server is the one that checks it. */
  onToken: (accessToken: string) => Promise<void>;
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

      await onToken(token);
      if (!cancelled) setBusy(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [response, onToken]);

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
