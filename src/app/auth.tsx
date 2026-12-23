import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, type TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { HangingSign, SignLettering } from '@/components/hanging-sign';
import { Button, Field, IconButton, Notice } from '@/components/ui/kit';
import { Space, Type, useTheme } from '@/constants/design';
import { isGoogleAuthConfigured } from '@/lib/google-auth';
import { useStore } from '@/lib/store';
import { t } from '@/lib/i18n';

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
  const [reveal, setReveal] = useState(false);
  const emailField = useRef<TextInput>(null);
  const passwordField = useRef<TextInput>(null);
  /** Address we told them to confirm, when sign-up returns no session. */
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;

    if (mode === 'signUp' && name.trim().length < 2) {
      setError(t('Enter your name.'));
      return;
    }
    if (!email.includes('@')) {
      setError(t('Enter a valid email address.'));
      return;
    }
    // Supabase's own floor. Checking it here means the error appears under the
    // field rather than arriving from the server after a round trip.
    if (password.length < 6) {
      setError(t('Use at least 6 characters for the password.'));
      return;
    }

    setBusy(true);
    const result =
      mode === 'signUp' ? await signUp(name, email, password) : await signIn(email, password);
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? t('Something went wrong. Try again.'));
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
      <View
        style={[
          styles.confirm,
          { backgroundColor: c.canvas, paddingTop: insets.top + Space.xl, paddingBottom: insets.bottom + Space.lg },
        ]}>
        <View style={styles.confirmMiddle}>
          <HangingSign width={226} cord={74} tone="brand">
            <Text style={[Type.title, { color: c.onBrand }]}>{t('Check your email')}</Text>
          </HangingSign>
          <Text style={[Type.body, styles.center, { color: c.textMuted }]}>
            {t('We sent a link to {email}. Open it on this phone, then come back and sign in.', {
              email: notice,
            })}
          </Text>
        </View>
        <Button
          label={t('Back to sign in')}
          onPress={() => {
            setNotice(null);
            setMode('signIn');
            setPassword('');
          }}
        />
      </View>
    );
  }

  const signingUp = mode === 'signUp';
  // iOS shows this as a card that already starts below the status bar.
  const top = Platform.OS === 'ios' ? Space.lg : insets.top + Space.sm;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      // iOS uses the scroll view's own insets instead: this is a sheet, and the
      // gap above it makes the padding here come up short.
      behavior={Platform.OS === 'ios' ? undefined : 'height'}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, { paddingTop: top, paddingBottom: insets.bottom + Space.xl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <View style={styles.sign} pointerEvents="box-none">
            <HangingSign width={150} cord={40}>
              <SignLettering size={28} color={c.onBoard} />
            </HangingSign>
          </View>
          <IconButton icon="close" label={t('Close')} onPress={() => router.back()} />
        </View>

        <View style={{ gap: Space.xs }}>
          <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
            {signingUp ? t('Create your account') : t('Welcome back')}
          </Text>
          <Text style={[Type.body, { color: c.textMuted }]}>
            {signingUp
              ? t('Save flats, watch an area, and let your own. Free, for both sides.')
              : t('Your saved flats and alerts are waiting.')}
          </Text>
        </View>

        {GoogleSignIn ? (
          <>
            <GoogleSignIn
              onSignedIn={async (profile) => {
                const result = await signInWithGoogle(profile);
                if (!result.ok) return setError(result.error ?? t('Something went wrong. Try again.'));
                router.back();
              }}
              onError={setError}
            />
            <View style={styles.divider}>
              <View style={[styles.line, { backgroundColor: c.border }]} />
              <Text style={[Type.caption, { color: c.textMuted }]}>{t('or use your email')}</Text>
              <View style={[styles.line, { backgroundColor: c.border }]} />
            </View>
          </>
        ) : null}

        <View style={{ gap: Space.lg }}>
          {signingUp ? (
            <Field
              label={t('Name')}
              value={name}
              onChangeText={setName}
              placeholder={t('Rahim Uddin')}
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailField.current?.focus()}
            />
          ) : null}
          <Field
            ref={emailField}
            label={t('Email')}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="username"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordField.current?.focus()}
          />
          <View>
            <Field
              ref={passwordField}
              label={t('Password')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('At least 6 characters')}
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              textContentType={signingUp ? 'newPassword' : 'password'}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!reveal}
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
              style={{ paddingRight: 72 }}
            />
            <Bouncy
              onPress={() => setReveal((shown) => !shown)}
              hitSlop={8}
              accessibilityLabel={reveal ? t('Hide password') : t('Show password')}
              style={styles.reveal}>
              <Text style={[Type.label, { color: c.textMuted }]}>{reveal ? t('Hide') : t('Show')}</Text>
            </Bouncy>
          </View>
        </View>

        {error ? (
          <Notice icon="alert-circle" tone="danger">
            {error}
          </Notice>
        ) : null}

        <View style={{ gap: Space.xs }}>
          <Button
            label={signingUp ? t('Create account') : t('Sign in')}
            loading={busy}
            onPress={() => void submit()}
          />
          <Button
            label={signingUp ? t('I already have an account') : t('I’m new here')}
            variant="plain"
            onPress={() => {
              setMode(signingUp ? 'signIn' : 'signUp');
              setError(null);
            }}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Space.xl, gap: Space.xl },
  top: { flexDirection: 'row', justifyContent: 'flex-end', minHeight: 128 },
  sign: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  line: { flex: 1, height: 1 },
  reveal: { position: 'absolute', right: Space.lg, top: 26, height: 52, justifyContent: 'center' },
  confirm: { flex: 1, paddingHorizontal: Space.xl },
  confirmMiddle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.xl },
  center: { textAlign: 'center' },
});
