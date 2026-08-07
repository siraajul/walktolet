# WalkToLet

**The To-Let sign, on a map.**

In Dhaka you find a flat by walking. You pace a neighbourhood reading handwritten
"To-Let" signs taped to building gates, phone the number, and hope it hasn't
already gone. The online alternatives are text-search classifieds: you filter by
area name and read a list. Neither answers the question a person standing on a
road in Dhanmondi actually has — *which building on this street has a flat free
right now?*

WalkToLet pins every listing to the gate it belongs to, and lets a tenant watch
an area so the next flat that opens finds them.

<p align="center">
  <img src="docs/screenshots/onboarding.png" width="24%" alt="Onboarding: To-Let signs, on a map" />
  <img src="docs/screenshots/map-dark.png" width="24%" alt="Map with clustered price pins over Dhaka" />
  <img src="docs/screenshots/listing.png" width="24%" alt="Listing detail showing the total needed on move-in day" />
  <img src="docs/screenshots/account.png" width="24%" alt="Account with area alerts and settings" />
</p>

---

## What it does

**For renters**

- **Map-first search** — price-pill markers over OpenStreetMap, clustered at
  wide zooms, with bilingual Bengali/English labels.
- **Nearby** — what's free within walking distance of where you're standing,
  distance-sorted, updating live as you walk.
- **Saved flats** — star anything worth a second look and compare later,
  instead of ringing every number on the way past.
- **Area alerts** — watch an area with a radius, rent ceiling, bedroom minimum
  and tenant type; get notified the moment a matching flat is posted.
- **Real cost up front** — advance months, service charge, and the total needed
  on move-in day. Filter for `Advance ≤ 1 month` and `No broker`.
- **Walk me there** — hands off to Google Maps for directions.

**For owners**

- **Pin your building** — move the map under a crosshair and drop the pin on the
  gate. No address typing.
- **Multi-flat buildings** — a landlord owns a building, not a flat, so units
  nest under one pin and "add another flat" keeps the location.
- **Keep it honest** — listings carry a freshness stamp, go stale after 21 days,
  and prompt you to reconfirm or mark rented.

---

## Why it's built this way

Most of the interesting decisions were forced by Dhaka rather than by taste.

**Owners drop their own pin.** Dhaka addresses ("House 32, Road 11, Block C")
geocode to road level at best. That's not precise enough to tell a walking user
which gate to knock on, so coordinates come from a person standing at the
building — GPS plus a manual nudge beats any geocoder here.

**OpenStreetMap for display, Google for directions.** MapLibre renders OSM
vector tiles with no API key and no per-load billing, and OSM already labels
Dhaka in both Bengali and English. Google keeps the routing, because that's the
traffic data people trust. Map style follows the system theme — a bright map
under dark chrome reads as a rendering bug.

**One account, both sides.** A person letting out the top floor is usually
renting somewhere themselves, so there is no tenant account and landlord
account — there is an account. Saving and alerting need one because both are
promises to come back to a person later: tied to a handset they die with a
reinstall, and neither could ever become a push notification.

**Advance is a first-class field.** It's routinely 3–6 months despite the
Premises Rent Control Act capping it at one, and it decides whether a tenant can
move at all. Classifieds bury it in a phone call; here it's filterable.

**One store module, swapped underneath.** Everything used to persist on device
through a single store; screens called actions and never touched storage. When
the Supabase backend landed, that seam is what made it a rewrite of one file
rather than of every screen — which is the whole argument for building it that
way while there was no server at all.

---

## Getting started

**Requirements**

| | |
| --- | --- |
| Node | 22+ |
| JDK | **17–21** — see below |
| Xcode | 26+ for iOS |
| Android SDK | with an emulator or a device |

> **JDK matters.** AGP 8.x supports JDK 17–21. On JDK 24+ the CMake configure
> tasks fail with *"A restricted method in java.lang.System has been called"*,
> because JDK 25 flipped `--illegal-native-access` to `deny`. Pin Gradle to a
> supported JDK in `~/.gradle/gradle.properties` — outside the project, since
> `expo prebuild` regenerates `android/`:
>
> ```properties
> org.gradle.java.home=/path/to/jdk-21
> ```

**Run it**

```bash
npm install
npm run android     # or: npm run ios
```

Both are **development builds**, not Expo Go — the app uses native modules
(MapLibre, notifications, location) that Expo Go doesn't ship. After the first
build, `npm start` is enough.

---

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Metro for the dev client |
| `npm run android` / `ios` | Build and install a dev build |
| `npm test` | Jest suite |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build:android` | Release AAB |
| `npm run build:android:apk-arm64` | Release APK, arm64 only (~58 MB) |
| `npm run distribute:android:apk` | Upload to Firebase App Distribution |

---

## Project structure

```
src/
  app/                  Expo Router routes — nothing else lives here
    (tabs)/             Map · Nearby · Account
    listing/[id].tsx    Listing detail
    post.tsx            Pin drop + publish
  components/           Shared UI
  constants/design.ts   Design tokens — colours, type, spacing, shadows
  lib/                  Domain logic, store, persistence
scripts/
  generate-assets.mjs   Every icon and splash, from one SVG
```

---

## Testing

```bash
npm test
```

43 tests over validation, geospatial maths and alert matching. They pin
defects found on-device rather than restating the implementation — the rent
check that accepted `৳27/mo`, the contact check that let 15 digits through, and
the rule that a family watcher should still hear about flats open to either
type. Freshness uses fake timers so the staleness boundary doesn't depend on
when the suite runs.

Component and navigation tests are not yet written.

---

## Distribution

Android ships through Firebase App Distribution — see
[distribution/README.md](distribution/README.md). Two constraints worth knowing
before you try:

- Distributing an **AAB** requires a linked Google Play account; without one the
  API returns `PLAY_ACCOUNT_NOT_LINKED`. The arm64 APK path needs no linking.
- **iOS distribution needs a paid Apple Developer membership** — Firebase
  requires an ad-hoc IPA with tester UDIDs registered before the build. A free
  Apple ID can install on your own devices, but the profile expires every
  7 days.

---

## Status

A working MVP on a live backend, internally distributed. Honestly:

- **Alerts are not push yet.** Matching runs in the app, so an alert arrives
  when you next open it rather than the moment a flat is posted. It now matches
  against every owner's listings rather than only this phone's, and there is a
  server-side twin of the rule in `alerts_matching_listing()` waiting for
  something to call it.
- **Google sign-in is built but dormant** until OAuth client IDs are configured.
- **Deleting a listing leaves its photos in R2.** The rows cascade; the objects
  do not.
- **The twelve sample flats are demo data** under one demo account.

## Roadmap

- [x] Supabase backend — Postgres with PostGIS, auth and row-level security
- [x] Owner photo uploads to Cloudflare R2, presigned by an Edge Function so
      account-wide R2 keys never reach the app bundle
- [ ] Server-side alert matching with push notifications
- [ ] Orphaned-object cleanup for deleted listings
- [ ] "Available from" date on listings
- [ ] Crowd-sourced sign spotting — let passers-by report a To-Let sign they walk past
