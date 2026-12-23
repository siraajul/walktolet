# Internal distribution (Firebase App Distribution)

Everything that can be automated is wired up. The steps below are the ones that
need your Google and Apple credentials, so they have to be run by you once.

## One-time setup

### 1. Create the Firebase project and register apps

```bash
npx firebase login
npx firebase projects:create walktolet          # or use an existing project
```

In the Firebase console, add two apps to the project:

| Platform | Bundle / package ID     |
| -------- | ----------------------- |
| Android  | `com.siraajul.WalkToLet` |
| iOS      | `com.siraajul.WalkToLet` |

Copy each **App ID** (looks like `1:1234567890:android:abcdef`) into your shell
profile, since the npm scripts read them from the environment:

```bash
export FIREBASE_ANDROID_APP_ID="1:...:android:..."
export FIREBASE_IOS_APP_ID="1:...:ios:..."
```

### 2. Create the tester group

In App Distribution → Testers & Groups, create a group with the alias
`internal` and add tester emails. The npm scripts target `--groups internal`.

> Testers receive an email invite and install through the Firebase App Tester
> app. On iOS each tester's device UDID must also be registered in your Apple
> Developer account **before** the build is made — see the iOS caveat below.

## Shipping a build

```bash
npm run build:android        # release APK, signed with android/app/release.keystore
npm run distribute:android   # uploads to the `internal` group
```

Release notes are read from `distribution/release-notes.txt` — edit it before
each upload.

## Android signing

A release keystore was generated at `android/app/release.keystore`, with its
credentials in `android/keystore.properties`. Both are gitignored.

**Back up both files somewhere safe now.** Android identifies an app by its
signing key: if you lose this keystore, you can never publish an update to any
device that installed a build signed with it — the only fix is a new package
name and asking every user to reinstall.

The template previously signed release builds with the *debug* keystore, which
Play Store rejects and which makes builds untrustworthy for testers. That is
now fixed in `android/app/build.gradle`, which falls back to debug signing only
when `keystore.properties` is absent.

## The iOS caveat

Firebase App Distribution for iOS needs an **ad-hoc or enterprise signed IPA**,
which requires:

1. A paid **Apple Developer Program** membership (USD 99/year), and
2. Every tester device UDID registered in the provisioning profile *before* the
   build is produced.

The dev builds currently on the iPhone are development-signed and cannot be
distributed to anyone else. Until the membership is in place, iOS internal
testing is limited to devices cabled to this Mac via `npm run ios`.

`npm run distribute:ios` is wired and will work as soon as you can export a
signed IPA to `build/WalkToLet.ipa`.

## Alternative worth considering

Since this is an Expo project, `eas build --profile preview` plus EAS internal
distribution handles both platforms — including iOS ad-hoc provisioning and UDID
registration — with less manual setup than Firebase. `eas-cli` is already
installed. Firebase is the better choice if you want distribution to sit next to
Crashlytics and Analytics later.
