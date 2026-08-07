import * as Linking from 'expo-linking';

import { supabase } from '@/lib/supabase';

/**
 * Completes a sign-in that started in an email.
 *
 * Confirmation and magic links go to Supabase, which verifies the token and
 * then redirects to the app's scheme with the session in the URL fragment:
 *
 *   walktolet://auth-callback#access_token=…&refresh_token=…
 *
 * The client is created with `detectSessionInUrl: false` because there is no
 * page URL to read on a phone, so nothing picks those tokens up on its own —
 * without this the link opens the app and silently does nothing, which looks
 * exactly like a broken link.
 */
export function parseAuthTokens(url: string): { access: string; refresh: string } | null {
  // Tokens arrive in the fragment, not the query, so they never reach a server
  // log on the way. Some providers use `?` instead, so try both.
  const fragment = url.split('#')[1] ?? url.split('?')[1];
  if (!fragment) return null;

  const params = new URLSearchParams(fragment);
  const access = params.get('access_token');
  const refresh = params.get('refresh_token');

  return access && refresh ? { access, refresh } : null;
}

async function complete(url: string): Promise<boolean> {
  const tokens = parseAuthTokens(url);
  if (!tokens) return false;

  const { error } = await supabase.auth.setSession({
    access_token: tokens.access,
    refresh_token: tokens.refresh,
  });

  if (error) {
    console.warn('[auth-callback] could not restore the session', error.message);
    return false;
  }

  return true;
}

/**
 * Listens for auth links, both while running and on a cold start.
 *
 * Returns an unsubscribe function.
 */
export function listenForAuthLinks(): () => void {
  const subscription = Linking.addEventListener('url', ({ url }) => {
    void complete(url);
  });

  // A link that launched the app arrives here rather than through the event.
  void Linking.getInitialURL().then((url) => {
    if (url) void complete(url);
  });

  return () => subscription.remove();
}
