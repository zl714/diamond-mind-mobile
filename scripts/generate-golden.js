/* generate-golden.js — runs the SHARED parity scenarios against the ORIGINAL
   web source (~/Desktop/coach-tracker/js, read-only) and writes the outputs to
   parity/golden/core.json. The jest suite then runs the same scenarios against
   src/core and must match exactly.

   Usage: node scripts/generate-golden.js [/path/to/coach-tracker/js]  */
'use strict';

const fs = require('fs');
const path = require('path');
const { freeze } = require('../parity/freeze');
const scenarios = require('../parity/scenarios');

const WEB_JS = process.argv[2] ||
  path.join(process.env.HOME, 'Desktop', 'coach-tracker', 'js');

// Contract load order (index.html of the web app).
const ORDER = ['constants', 'model', 'benchmarks', 'programs-data', 'stats',
  'pitchsmart', 'migrate', 'store', 'drills-seed', 'generator-data', 'generator'];

freeze();

// window + in-memory localStorage (same shape the mobile shim installs in node)
globalThis.window = globalThis;
const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(String(k)) ? mem.get(String(k)) : null),
  setItem: (k, v) => { mem.set(String(k), String(v)); },
  removeItem: k => { mem.delete(String(k)); }
};
globalThis.window.CT = {};

ORDER.forEach(f => require(path.join(WEB_JS, f + '.js')));
const CT = globalThis.CT;

// Inline copy of the boot sweep (js/app.js:333-342) for the web golden run.
function autoCompleteEndedAssignments() {
  try {
    CT.store.all('programAssignments').forEach(function (a) {
      if (a.status === 'completed') return;
      const prog = CT.store.getById('programs', a.programId);
      if (prog && CT.programs.isEnded(prog, a)) {
        CT.store.update('programAssignments', a.id, { status: 'completed' });
      }
    });
  } catch (e) { console.warn('sweep failed:', e); }
}

const out = scenarios.run(CT, autoCompleteEndedAssignments);

const dest = path.join(__dirname, '..', 'parity', 'golden', 'core.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out, null, 2));
console.log('golden written:', dest, '(' + Object.keys(out).join(', ') + ')');
