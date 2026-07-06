/* index.js — single entry point for the ported Diamond Mind core.
   Imports the verbatim web files IN THE CONTRACT LOAD ORDER
   (constants → model → benchmarks → programs-data → stats → pitchsmart →
    migrate → store → drills-seed → generator-data → generator), matching
   index.html of the web app. Each file is an IIFE that assigns onto
   window.CT — the shim maps window → globalThis first.

   Usage:  import CT from '@/core';   (or const CT = require('./src/core'))  */
require('./shim');
require('./constants');
require('./model');
require('./benchmarks');
require('./programs-data');
require('./stats');
require('./pitchsmart');
require('./migrate');
require('./store');
require('./drills-seed');
require('./generator-data');
require('./generator');
require('./io-core');
require('./boot');

module.exports = globalThis.CT;
module.exports.default = globalThis.CT;
