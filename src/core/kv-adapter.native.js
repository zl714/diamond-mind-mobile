/* kv-adapter.native.js — iOS/Android storage adapter: SYNCHRONOUS
   localStorage-compatible surface over expo-sqlite/kv-store. store.js is
   synchronous by design — do NOT async-ify. Metro resolves this file on
   native; web/node get kv-adapter.js (which never touches expo-sqlite). */
'use strict';

const Storage = require('expo-sqlite/kv-store').default;

module.exports = function createAdapter() {
  return {
    getItem: function (k) {
      const v = Storage.getItemSync(String(k));
      return v == null ? null : v;
    },
    setItem: function (k, v) { Storage.setItemSync(String(k), String(v)); },
    removeItem: function (k) { Storage.removeItemSync(String(k)); }
  };
};
