/* freeze.js — deterministic environment for golden parity runs.
   Freezes the clock (local noon, 2026-07-06) and seeds Math.random so
   uid()/timestamps are identical between the web-source golden run and the
   mobile-core jest run. MUST be called before requiring any core module. */
'use strict';

const RealDate = Date;
const RealRandom = Math.random;

function freeze() {
  // Local noon so todayISO() (which converts via getTimezoneOffset) is stable.
  const FIXED_MS = new RealDate(2026, 6, 6, 12, 0, 0, 0).getTime(); // Jul 6 2026

  class FrozenDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(FIXED_MS);
      else super(...args);
    }
    static now() { return FIXED_MS; }
  }
  globalThis.Date = FrozenDate;

  // mulberry32 — seeded PRNG so uid() suffixes are reproducible.
  let s = 0xC0FFEE;
  Math.random = function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function unfreeze() {
  globalThis.Date = RealDate;
  Math.random = RealRandom;
}

module.exports = { freeze, unfreeze, TODAY: '2026-07-06' };
