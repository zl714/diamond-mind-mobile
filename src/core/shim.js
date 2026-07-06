/* shim.js — environment shim so the verbatim web core files run unmodified in
   React Native / Node. MUST be imported before any other core file.

   1. `window` -> globalThis (every core file is an IIFE assigning onto window.CT).
   2. `localStorage` -> platform adapter (kv-adapter):
      - native (iOS/Android): SYNCHRONOUS expo-sqlite/kv-store binding
        (kv-adapter.native.js — Metro platform resolution)
      - web: the browser's real localStorage (shim returns early)
      - node/jest: in-memory Map fallback (kv-adapter.js)
      store.js is synchronous by design — do NOT async-ify.

   Storage keys remain byte-identical to the web app:
   'diamondMind.v3', 'diamondMind.v3.trash' (+ '.corrupt'). */
(function () {
  'use strict';

  if (typeof globalThis.window === 'undefined' || globalThis.window == null) {
    globalThis.window = globalThis;
  }
  globalThis.window.CT = globalThis.window.CT || {};

  // Real browser localStorage (web / jsdom): leave it alone. Guarded so the
  // Node >=22 experimental localStorage stub (throws/warns without a backing
  // file) never wins over our adapter.
  try {
    if (typeof navigator !== 'undefined' && navigator.product !== 'ReactNative' &&
        typeof globalThis.localStorage === 'object' && globalThis.localStorage &&
        typeof globalThis.localStorage.getItem === 'function' &&
        typeof document !== 'undefined') {
      return;
    }
  } catch (e) { /* fall through to the adapter */ }

  const adapter = require('./kv-adapter')();
  globalThis.localStorage = adapter;
  globalThis.window.localStorage = adapter;
})();
