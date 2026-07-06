# Diamond Mind — Mobile

Diamond Mind is a native iOS/Android coaching app for youth/HS baseball
programs — a React Native (Expo) rebuild of the [Diamond Mind web
app](https://github.com/zl714/diamond-mind-coach), sharing the exact same
data model and storage format so a web export imports here with zero
translation.

All data lives on-device (offline-first, zero network calls). Nothing is
uploaded anywhere.

## Features

- **Home dashboard** — arm-safety hero ring, players needing attention,
  today's due sessions, activity feed, quick "Log lesson"
- **Roster** — players + assessments, search, delete with a 10-minute undo
- **Player profile** — 20-80 tool grades, trend charts, activity timeline,
  arm-safety strip, JSON export for a single player
- **Train** — build a program by hand, or generate an age/eligibility-gated
  training program from a player's own assessed numbers (Pitch Smart
  preflight, in-season locks, required attestations)
- **Arm Safety console** — Pitch Smart clearance (remaining throws today,
  days until eligible, ACWR, consecutive-day + annual-innings-cap warnings)
  per pitcher, with a workload chart and one-tap outing logging
- **Assessments** — a modular assessment wizard (hitting/throwing/speed/
  fielding/body) with live age-band percentiles
- **Season** — box scores (batting/pitching/fielding), season stats, game
  finalize → auto-logs pitching workload to Pitch Smart
- **Daily check-ins** — sleep/soreness/pain, auto-escalates pain flags
- **Settings** — export all data, import (replaces everything, accepts
  legacy Coach Tracker v2 files too), start-fresh

## Screenshots

| Dashboard | Player profile | Log a lesson |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Player profile](docs/screenshots/player-profile.png) | ![Log lesson](docs/screenshots/log-lesson.png) |

| Generate a program | Generated program |
|---|---|
| ![Program wizard](docs/screenshots/program-wizard.png) | ![Generated program](docs/screenshots/generated-program.png) |

## Run it on your phone tonight

You don't need a Mac, an Apple Developer account, or Xcode for this — just
the free **Expo Go** app.

1. Install **Expo Go** on your phone: [App Store](https://apps.apple.com/app/expo-go/id982107779) (iOS) or [Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent) (Android).
2. On your computer, in this folder:
   ```bash
   npm install
   npx expo start
   ```
3. A QR code prints in the terminal (and opens in a browser tab).
   - **iPhone**: open the Camera app and point it at the QR code, tap the
     banner that appears.
   - **Android**: open Expo Go, tap "Scan QR code", scan it.
4. Your phone and computer must be on the **same Wi-Fi network**. If the
   QR code fails to load (corporate/guest Wi-Fi that blocks LAN traffic),
   press `s` in the terminal to switch to tunnel mode and re-scan.

The app boots empty on first run, or import a Diamond Mind (web or mobile)
export from **Settings → Import**.

## Building a real app (TestFlight / Play internal testing)

For something installable outside Expo Go (needed once you want app icon,
push notifications, or to hand it to another coach without them installing
Expo Go), use **EAS Build** — Expo's free-tier cloud build service.

### One-time setup

1. Create a free [Expo account](https://expo.dev/signup) and log in:
   ```bash
   npx eas login
   ```
2. Link this project to a real EAS project (the `extra.eas.projectId` in
   `app.json` is currently a placeholder):
   ```bash
   npx eas init
   ```
3. **iOS (TestFlight)** — you need a paid **Apple Developer account**
   ($99/year, [developer.apple.com](https://developer.apple.com/programs/)).
   EAS can create your App Store Connect app + provisioning/signing for you
   interactively the first time you run a build.
4. **Android (Play internal testing)** — you need a one-time **$25 Google
   Play Developer account** ([play.google.com/console](https://play.google.com/console/signup)).
   EAS can generate and manage your Android signing key for you.

### Build

```bash
# internal test build (installs directly via a link, no store review)
npx eas build --profile preview --platform ios
npx eas build --profile preview --platform android

# store-track build
npx eas build --profile production --platform ios
npx eas build --profile production --platform android
```

Each command prints a build page URL; when it finishes, iOS gives you a
TestFlight-installable `.ipa` link and Android gives you an installable
`.apk`/`.aab`.

### Submit to TestFlight / Play internal track

Fill in the placeholders in `eas.json` under `submit.production` first
(`appleId`, `ascAppId`, `appleTeamId` for iOS; a Play Console service-account
JSON key path for Android — Play Console → Setup → API access), then:

```bash
npx eas submit --platform ios
npx eas submit --platform android
```

iOS review for TestFlight internal testing is usually near-instant; Android
internal testing tracks are also fast (no full review needed for internal
testers).

## Commands

```bash
npm test                          # 105 golden-parity + behavior tests (jest, no native deps)
npm run golden                    # regenerate goldens from ~/Desktop/coach-tracker/js
npx tsc --noEmit                  # typecheck
npx expo start                    # dev server — Expo Go, or press w for web
npx expo export --platform web    # static web build (used for CI-style screenshot QA)
```

## Architecture

The web app's pure-logic modules are copied **byte-identical** into
`src/core/` and run unmodified behind a `window`/`localStorage` shim.
Storage keys are byte-identical too (`diamondMind.v3`,
`diamondMind.v3.trash`), so a web Export imports with zero schema
translation.

- `src/core/` — 11 verbatim web files (constants, model, benchmarks,
  programs-data, stats, pitchsmart, migrate, store, drills-seed,
  generator-data, generator) + `shim.js`, `kv-adapter[.native].js`,
  `io-core.js` (pure export/import envelope), `boot.js`, `index.js`
  (contract load order).
- `src/lib/` — `theme.ts` (frozen token system + `layout.maxContentWidth`
  large-screen clamp), `haptics.ts`, `useStore.ts` (store.subscribe →
  `useSyncExternalStore`, plus a focus-triggered re-render), `io-native.ts`
  (native share/picker on iOS/Android, Blob download / real `<input
  type=file>` on web).
- `src/app/` — expo-router: `(tabs)` shell (Home · Roster · Mound · Train ·
  Season) plus stack routes for player/game/program detail, sheets
  (session-log, player-form, game-form, checkin), and full-screen wizards
  (assessment, program builder, program generator).
- `parity/` — golden parity suite. `scripts/generate-golden.js` runs
  `parity/scenarios.js` against the ORIGINAL web source (read-only) under a
  frozen clock + seeded PRNG and writes `parity/golden/core.json`; jest runs
  the same scenarios against `src/core` and must match exactly.

## Invariants (do not break)

- store stays SYNCHRONOUS — never async-ify `src/core/store.js`
- age band derived from birthdate at read time, never stored
- append-only collections (metricReadings, workloadLogs) throw on update()
- assignments never pre-generate sessions; boot order: load → seeds.ensure →
  autoCompleteEndedAssignments — before first render (`src/app/_layout.tsx`)
- trash lives outside state so exports stay clean
- RULES_VERSION 2 stamped into generatorMeta unchanged
- brand cyan #00AEEF is non-text only; red is danger only; Savant ramp never
  used for brand chrome
