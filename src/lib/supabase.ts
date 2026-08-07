import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

import { readText, removeKey, writeText } from '@/lib/storage';
import type { Database } from '@/lib/database.types';

/**
 * The Supabase client.
 *
 * The publishable key ships in the bundle on purpose — it identifies the
 * project, it does not grant anything. Row-level security is what decides who
 * reads what, which is why an anonymous request for `alerts` comes back empty
 * rather than forbidden.
 */
const extra = Constants.expoConfig?.extra ?? {};

const url = extra.supabaseUrl as string | undefined;
const key = extra.supabaseKey as string | undefined;

export const isSupabaseConfigured = Boolean(url && key);

/**
 * Sessions live in the same document-directory JSON store as everything else.
 *
 * The usual choice here is AsyncStorage, but that is a native module, and
 * adding one means every developer and every tester needs a fresh build before
 * the app will start. expo-file-system is already linked, so this costs
 * nothing. SecureStore was the other candidate and is the wrong shape: it caps
 * values at 2 KB on Android and a Supabase session with a Google id_token can
 * exceed that, failing only for some users and only sometimes.
 */
const sessionStorage = {
  getItem: async (name: string) => readText(name),
  setItem: async (name: string, value: string) => writeText(name, value),
  removeItem: async (name: string) => removeKey(name),
};

export const supabase = createClient<Database>(url ?? 'http://localhost', key ?? 'anon', {
  auth: {
    storage: sessionStorage,
    persistSession: true,
    autoRefreshToken: true,
    // No URL to read a session out of: the app is not a web page, and OAuth
    // comes back through a deep link that expo-auth-session hands us directly.
    detectSessionInUrl: false,
  },
});

/** Where uploaded photos are served from. */
export const r2PublicUrl = (extra.r2PublicUrl as string | undefined) ?? '';

export function photoUrl(objectKey: string): string {
  return `${r2PublicUrl}/${objectKey}`;
}
