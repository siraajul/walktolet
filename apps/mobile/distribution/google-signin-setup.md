# Enabling Google sign-in

The code is complete. Google sign-in stays hidden in the app until the OAuth
client IDs below are filled in, so nothing is broken while this is pending —
the phone flow keeps working.

## Why this needs you

`google-services.json` currently reports `oauth_clients: 0`. Firebase creates
OAuth clients only once Google is enabled as a sign-in provider, and the Android
client must be bound to your app's signing fingerprints, which live in a
keystore only you should hold.

## Steps

### 1. Enable the provider

Firebase console → **Authentication** → *Sign-in method* → enable **Google**.

### 2. Register both signing fingerprints

Project Settings → *Your apps* → Android app → **Add fingerprint**. Add both, or
Google sign-in will work in one build type and fail in the other:

```
Release  D7:CC:D9:C6:25:A8:FB:CC:D9:10:96:1F:E9:1B:1B:1C:73:C2:CE:70
Debug    5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
```

### 3. Collect the client IDs

Re-download `google-services.json` (it will now contain `oauth_client` entries),
and open Google Cloud Console → *APIs & Services* → **Credentials** for the same
project. You need:

| ID | Where it comes from |
| --- | --- |
| **Web client** | Auto-created as "Web client (auto created by Google Service)" |
| **Android client** | Auto-created once a fingerprint is registered |
| **iOS client** | Create manually: *Create credentials* → OAuth client ID → iOS, bundle ID `com.siraajul.WalkToLet` |

### 4. Paste them into `app.json`

```json
"extra": {
  "googleAuth": {
    "webClientId": "…apps.googleusercontent.com",
    "androidClientId": "…apps.googleusercontent.com",
    "iosClientId": "…apps.googleusercontent.com"
  }
}
```

Then give the API the same IDs, separated by commas, as `GOOGLE_CLIENT_IDS`
(`apps/api/.env.example`). It asks Google whose sign-in each one is, and refuses
any made for another app.

The button appears automatically once any of these is non-empty.

### 5. Rebuild

`expo-crypto` ships native code, so a JS reload is not enough:

```bash
npm run android
npm run ios
```

## What sign-in gives you

A Google account fills in name and verified email in one tap, versus typing a
name and an 11-digit number. The account is still stored on-device — Google
verifies *who* the person is, not where their data lives. That changes when the
backend lands.

Note that owners signing in with Google have **no phone number** on their
account, and listings need a contact number. The post form falls back to an
empty contact field for them, so they enter it once on their first listing.
