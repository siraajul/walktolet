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

- **Onboarding that does something** — four questions (who, budget, area,
  location) that become the map's filters and starting point, with the number of
  matching flats updating as you answer.
- **Map-first search** — price-pill markers over OpenStreetMap, clustered at
  wide zooms, with bilingual Bengali/English labels.
- **Nearby** — what's free within walking distance of where you're standing,
  distance-sorted, updating live as you walk.
- **Saved flats** — star anything worth a second look and compare later,
  instead of ringing every number on the way past.
- **Area alerts** — watch an area with a radius, rent ceiling, bedroom minimum
  and tenant type; matches are checked each time the app opens.
- **Real cost up front** — advance months, service charge, and the total needed
  on move-in day. Filter for one month's advance and no broker, or drag
  the rent ceiling against a chart of what it rules out.
- **Walk me there** — hands off to Google Maps for directions.
- **Snap a To-Let sign** — photograph a board on a gate. The phone reads the
  number and rent (Apple Vision, ML Kit; nothing is uploaded) and pins it. It
  reads Latin script only; anything it misses is typed.
- **Is this rent fair?** — each flat against others of the same size nearby,
  and nothing at all when there are fewer than three to compare.
- **Rents by area** — lowest, highest and typical.
- **Near my work or university** — distance from one place, on every flat.
- **Building reports** — water, gas, power, flooding, landlord, as fixed
  answers rather than free text.
- **Flatmates** — a mess seat or a person for one, matched on counted reasons.
- **Bangla** — the whole app, switchable on the first screen and in settings.

**For owners**

- **Pin your building** — move the map under a To-Let post and plant it on the
  gate. No address typing.
- **One question at a time** — six short steps, each checked before the next.
- **Multi-flat buildings** — a landlord owns a building, not a flat, so units
  nest under one pin and "add another flat" keeps the location.
- **Keep it honest** — listings carry a freshness stamp, go stale after 21 days,
  and prompt you to reconfirm or mark rented. A weekly "Still free?"
  notification can be answered without opening anything else.
- **Claim a photographed board** — start a listing from what it already says.

> **On this phone only, for now.** Snapped signs, "it's gone" reports, building
> reports and flatmate posts have no server yet, and the screens say so. They
> live in `src/lib/community.tsx`; connecting one means rewriting its actions
> and turning on `SHARED`.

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

**One store module, swapped underneath.** Screens call actions in
`src/lib/store.tsx` and never touch the network. That seam is why moving from
on-device storage to one backend, and later to our own API, meant rewriting one
file rather than every screen.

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

Install once at the top of the repository, start the API there (see the
[main README](../../README.md)), then from this folder:

```bash
npm run android     # or: npm run ios
```

In development the app looks for the API on port 4000 of the computer Metro
runs on, so there is nothing to set. Without one it shows sample flats and says
so. **A release needs `extra.apiUrl` in `app.json`**, over https.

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

All of these run from `apps/mobile`.

---

## Project structure

```
src/
  app/                  Expo Router routes — nothing else lives here
    (tabs)/             Map · Nearby · You
    listing/[id].tsx    Listing detail
    post.tsx            Letting a flat, step by step
  components/           Shared UI
  constants/design.ts   Design tokens — colours, type, spacing, shadows
  lib/                  Store, API client, on-device storage, wording
scripts/
  generate-assets.mjs   Every icon and splash, from one SVG
```

Rules the website needs too (rents, filters, areas, colours) live in
`packages/core`.

---

## Testing

```bash
npm test
```

Validation, filters, geospatial maths, alert matching, error wording, and that
every sentence has its Bangla, including the ones the API sends. They pin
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

A working MVP, internally distributed. Honestly:

- **The released 1.0.4 still talks to the old backend.** The next release needs
  the API hosted and its address in `app.json`. Accounts there were not carried
  over, so people sign up again.
- **Alerts are not push yet.** Matching runs in the app, so an alert arrives
  when you next open it rather than the moment a flat is posted.
- **Google sign-in is built but dormant** until OAuth client IDs are configured.

## Roadmap

- [x] Our own API on PostgreSQL, with Elasticsearch for search
- [x] Owner photo uploads to Cloudflare R2, signed by the API so the bucket's
      keys never reach the app
- [ ] Server-side alert matching with push notifications
- [ ] "Available from" date on listings
- [ ] Crowd-sourced sign spotting — let passers-by report a To-Let sign they walk past
