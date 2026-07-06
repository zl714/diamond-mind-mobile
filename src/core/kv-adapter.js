/* kv-adapter.js — web/node resolution of the storage adapter.
   On web the browser's real localStorage is used (shim.js returns early);
   in node/jest this in-memory fallback keeps the core console-testable.
   Native (iOS/Android) resolves kv-adapter.native.js instead — a SYNCHRONOUS
   expo-sqlite/kv-store binding. */
'use strict';

module.exports = function createAdapter() {
  const mem = new Map();
  return {
    getItem: function (k) { return mem.has(String(k)) ? mem.get(String(k)) : null; },
    setItem: function (k, v) { mem.set(String(k), String(v)); },
    removeItem: function (k) { mem.delete(String(k)); },
    _mem: mem
  };
};
