# Diamond Mind Mobile

React Native (Expo) port of the Diamond Mind web app (`~/Desktop/coach-tracker`).
The web app's pure-logic modules are copied **byte-identical** into `src/core/`
and run unmodified behind a `window`/`localStorage` shim. Storage keys are
byte-identical too (`diamondMind.v3`, `diamondMind.v3.trash`), so a web Export
imports with zero schema translation.

## Layout

- `src/core/` — 11 verbatim web files (constants, model, benchmarks,
  programs-data, stats, pitchsmart, migrate, store, drills-seed,
  generator-data, generator) + `shim.js`, `kv-adapter[.native].js`,
  `io-core.js` (pure export/import envelope), `boot.js`, `index.js`
  (contract load order).
- `src/lib/` — `theme.ts` (frozen token system), `haptics.ts`, `useStore.ts`
  (store.subscribe → useSyncExternalStore), `io-native.ts` (picker/share).
- `src/app/` — expo-router: `(tabs)` shell (Home · Roster · Mound · Train ·
  Season), `settings` (export/import/start-fresh — COMPLETE), `session-log`
  formSheet (stub until stage 2).
- `parity/` — golden parity suite. `scripts/generate-golden.js` runs
  `parity/scenarios.js` against the ORIGINAL web source (read-only) under a
  frozen clock + seeded PRNG and writes `parity/golden/core.json`; jest runs
  the same scenarios against `src/core` and must match exactly.

## Commands

```bash
npm test          # golden parity + invariant tests (node, no native deps)
npm run golden    # regenerate goldens from ~/Desktop/coach-tracker/js
npx expo start    # dev server (Expo Go works — expo-sqlite kv-store)
npx expo export --platform web
```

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
