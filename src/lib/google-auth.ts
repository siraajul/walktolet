import Constants from 'expo-constants';

/**
 * Google sign-in for owner accounts.
 *
 * Phone entry is the fallback, not the default: a landlord posting from a
 * street corner should not have to type a name and an 11-digit number before
 * they can list anything. Google returns both, verified, in one tap.
 *
 * The client IDs live in app.json under `extra.googleAuth` because they differ
 * per platform and are not secrets — they identify the app, and the OAuth flow
 * is protected by PKCE plus the redirect URI registered against them.
 *
 * This module deliberately imports nothing from `expo-auth-session`, so it stays
 * safe to import anywhere. The provider lives in `components/google-sign-in`.
 */
type GoogleAuthConfig = {
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
};

export function googleAuthConfig(): GoogleAuthConfig {
  return (Constants.expoConfig?.extra?.googleAuth ?? {}) as GoogleAuthConfig;
}

/** False until the Firebase/Google Cloud OAuth clients exist. */
export function isGoogleAuthConfigured(): boolean {
  const config = googleAuthConfig();
  return Boolean(config.webClientId || config.androidClientId || config.iosClientId);
}

export type GoogleProfile = {
  name: string;
  email: string;
  picture?: string;
};

/** Exchanges an access token for the profile fields the owner account needs. */
export async function fetchGoogleProfile(accessToken: string): Promise<GoogleProfile | null> {
  try {
    const response = await fetch('https://www.googleapis.com/userinfo/v2/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) return null;

    const profile = (await response.json()) as { name?: string; email?: string; picture?: string };
    if (!profile.email) return null;

    return {
      name: profile.name ?? profile.email.split('@')[0],
      email: profile.email,
      picture: profile.picture,
    };
  } catch {
    return null;
  }
}
