import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
    return require('@/components/google-sign-in').GoogleSignIn as typeof import('@/components/google-sign-in').GoogleSignIn;
  } catch (error) {
    console.warn('[auth] Google sign-in unavailable — rebuild the app after installing it.', error);
    return null;
  }
}

export default function AuthScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signUp, signIn, signInWithGoogle } = useStore();

  const [mode, setMode] = useState<Mode>('signUp');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const GoogleSignIn = loadGoogleSignIn();

  const submit = () => {
    const result = mode === 'signUp' ? signUp(name, phone) : signIn(phone);

    if (!result.ok) {
      setError(result.error ?? 'Something went wrong.');
      return;
    }

    setError(null);
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        contentContainerStyle={{ padding: Space.xl, paddingTop: insets.top + Space.xl, gap: Space.lg }}
        keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.close}>
          <Ionicons name="close" size={26} color={c.text} />
        </Pressable>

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
              : 'Sign in with the mobile number you registered.'}
          </Text>
        </View>

        {GoogleSignIn ? (
          <>
            <GoogleSignIn
              onSignedIn={(profile) => {
                signInWithGoogle(profile);
                router.back();
              }}
              onError={setError}
            />

            <View style={styles.divider}>
              <View style={[styles.line, { backgroundColor: c.border }]} />
              <Text style={[Type.caption, { color: c.textMuted }]}>or use your number</Text>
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
            label="Mobile number"
            icon="call-outline"
            value={phone}
            onChange={setPhone}
            placeholder="01XXXXXXXXX"
            keyboardType="phone-pad"
          />
        </View>

        {error ? (
          <View style={[styles.error, { backgroundColor: c.surfaceSunken }]}>
            <Ionicons name="alert-circle-outline" size={18} color={c.danger} />
            <Text style={[Type.caption, { color: c.danger, flex: 1 }]}>{error}</Text>
          </View>
        ) : null}

        <Pressable onPress={submit} style={[styles.cta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>
            {mode === 'signUp' ? 'Create account' : 'Sign in'}
          </Text>
        </Pressable>

        <Pressable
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
        </Pressable>

        <Text style={[Type.caption, styles.note, { color: c.textMuted }]}>
          Accounts are stored on this device only. Google sign-in verifies your identity; SMS
          verification for phone accounts arrives with the backend.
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
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  keyboardType?: 'phone-pad' | 'numeric';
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
  note: { textAlign: 'center', lineHeight: 18 },
});
