import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { isGoogleAuthConfigured } from '@/lib/google-auth';
import { useStore } from '@/lib/store';

type Mode = 'signUp' | 'signIn';

/**
 * Loads the Google button only when OAuth is configured.
 *
 * A plain top-level import would evaluate `expo-auth-session` — and its native
 * `expo-crypto` dependency — on every launch, so an unbuilt or unconfigured
 * Google flow crashed the whole screen. `require` inside a guard defers that
 * evaluation, and the catch keeps a missing native module from being fatal.
 */
function loadGoogleSignIn() {
  if (!isGoogleAuthConfigured()) return null;

  try {
    // Deferred on purpose: a static import would load expo-auth-session and
    // its native expo-crypto dependency on every launch.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@/components/google-sign-in')
      .GoogleSignIn as typeof import('@/components/google-sign-in').GoogleSignIn;
  } catch (error) {
    console.warn('[auth] Google sign-in unavailable — rebuild the app after installing it.', error);
    return null;
  }
}

/**
 * Resolved once, at module scope.
 *
 * Calling this during render returns a *component type*, and a type that is
 * not referentially stable across renders makes React unmount and remount the
 * whole subtree — losing any state inside the Google button every time this
 * screen re-renders, which it does on every keystroke.
 */
const GoogleSignIn = loadGoogleSignIn();

export default function AuthScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signUp, signIn, signInWithGoogle } = useStore();

  const [mode, setMode] = useState<Mode>('signUp');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Address we told them to confirm, when sign-up returns no session. */
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;

    if (mode === 'signUp' && name.trim().length < 2) {
      setError('Enter your name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    // Supabase's own floor. Checking it here means the error appears under the
    // field rather than arriving from the server after a round trip.
    if (password.length < 6) {
      setError('Use at least 6 characters for the password.');
      return;
    }

    setBusy(true);
    const result =
      mode === 'signUp' ? await signUp(name, email, password) : await signIn(email, password);
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? 'Something went wrong.');
      return;
    }

    setError(null);

    // The account exists but there is no session yet. Closing the form here
    // would drop them on a signed-out screen with no explanation for why.
    if (result.needsConfirmation) {
      setNotice(email.trim());
      return;
    }

    router.back();
  };

  if (notice) {
    return (
      <View style={[styles.confirm, { backgroundColor: c.canvas, paddingTop: insets.top + Space.xxl }]}>
        <View style={[styles.mark, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="mail-unread-outline" size={32} color={c.brandStrong} />
        </View>
        <Text style={[Type.display, { color: c.text }]}>Confirm your email</Text>
        <Text style={[Type.body, styles.note, { color: c.textMuted }]}>
          We sent a link to {notice}. Open it, then come back and sign in — your account is not
          active until you do.
        </Text>
        <Bouncy
          onPress={() => {
            setNotice(null);
            setMode('signIn');
            setPassword('');
          }}
          style={[styles.cta, styles.confirmCta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>Back to sign in</Text>
        </Bouncy>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        contentContainerStyle={{ padding: Space.xl, paddingTop: insets.top + Space.xl, gap: Space.lg }}
        keyboardShouldPersistTaps="handled">
        <Bouncy onPress={() => router.back()} hitSlop={10} style={styles.close}>
          <Ionicons name="close" size={26} color={c.text} />
        </Bouncy>

        <View style={[styles.mark, { backgroundColor: c.brandSoft }]}>
          <Ionicons name="home" size={32} color={c.brandStrong} />
        </View>

        <View style={{ gap: Space.xs }}>
          <Text style={[Type.display, { color: c.text }]}>
            {mode === 'signUp' ? 'Create your account' : 'Welcome back'}
          </Text>
          <Text style={[Type.body, { color: c.textMuted }]}>
            {mode === 'signUp'
              ? 'Save flats, watch an area for new ones, and list your own — one account does all three.'
              : 'Sign in with the email you registered.'}
          </Text>
        </View>

        {GoogleSignIn ? (
          <>
            <GoogleSignIn
              onSignedIn={async (profile) => {
                const result = await signInWithGoogle(profile);
                if (!result.ok) return setError(result.error ?? 'Google sign-in failed.');
                router.back();
              }}
              onError={setError}
            />

            <View style={styles.divider}>
              <View style={[styles.line, { backgroundColor: c.border }]} />
              <Text style={[Type.caption, { color: c.textMuted }]}>or use your email</Text>
              <View style={[styles.line, { backgroundColor: c.border }]} />
            </View>
          </>
        ) : null}

        <View style={{ gap: Space.md }}>
          {mode === 'signUp' ? (
            <Field
              label="Your name"
              icon="person-outline"
              value={name}
              onChange={setName}
              placeholder="e.g. Rahim Uddin"
            />
          ) : null}

          <Field
            label="Email"
            icon="mail-outline"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Field
            label="Password"
            icon="lock-closed-outline"
            value={password}
            onChange={setPassword}
            placeholder="At least 6 characters"
            autoCapitalize="none"
            secureTextEntry
          />
        </View>

        {error ? (
          <View style={[styles.error, { backgroundColor: c.surfaceSunken }]}>
            <Ionicons name="alert-circle-outline" size={18} color={c.danger} />
            <Text style={[Type.caption, { color: c.danger, flex: 1 }]}>{error}</Text>
          </View>
        ) : null}

        <Bouncy
          onPress={submit}
          haptic="medium"
          disabled={busy}
          style={[styles.cta, { backgroundColor: c.brand, opacity: busy ? 0.6 : 1 }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>
            {busy ? 'One moment…' : mode === 'signUp' ? 'Create account' : 'Sign in'}
          </Text>
        </Bouncy>

        <Bouncy
          onPress={() => {
            setMode(mode === 'signUp' ? 'signIn' : 'signUp');
            setError(null);
          }}
          style={styles.switch}>
          <Text style={[Type.caption, { color: c.textMuted }]}>
            {mode === 'signUp' ? 'Already registered? ' : 'New here? '}
            <Text style={{ color: c.brandStrong }}>
              {mode === 'signUp' ? 'Sign in' : 'Create an account'}
            </Text>
          </Text>
        </Bouncy>

        <Text style={[Type.caption, styles.note, { color: c.textMuted }]}>
          Your saved flats and alerts follow the account, not the phone. Add a mobile number later
          from your profile — renters call it directly when you list a flat.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  icon,
  value,
  onChange,
  placeholder,
  keyboardType,
  autoCapitalize,
  secureTextEntry,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  keyboardType?: 'phone-pad' | 'numeric' | 'email-address';
  autoCapitalize?: 'none' | 'sentences';
  secureTextEntry?: boolean;
}) {
  const c = useTheme();

  return (
    <View style={{ gap: Space.xs }}>
      <Text style={[Type.caption, { color: c.textMuted }]}>{label}</Text>
      <View style={[styles.field, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name={icon} size={18} color={c.textMuted} />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={c.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          secureTextEntry={secureTextEntry}
          style={[Type.body, { color: c.text, flex: 1, paddingVertical: Space.md }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  close: { alignSelf: 'flex-end' },
  mark: {
    width: 64,
    height: 64,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  error: { flexDirection: 'row', alignItems: 'center', gap: Space.sm, padding: Space.md, borderRadius: Radius.md },
  cta: { paddingVertical: Space.lg, borderRadius: Radius.md, alignItems: 'center' },
  google: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: Space.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  switch: { alignItems: 'center' },
  confirm: { flex: 1, alignItems: 'center', gap: Space.md, paddingHorizontal: Space.xl },
  confirmCta: { alignSelf: 'stretch', marginTop: Space.sm },
  note: { textAlign: 'center', lineHeight: 18 },
});
