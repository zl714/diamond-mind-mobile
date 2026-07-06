/* io-core.js — the PURE half of the web app's js/io.js (extracted, no DOM).
   Envelope building, validation and migration for export/import. The native
   side (lib/io-native.ts) wraps this with expo-file-system / expo-sharing /
   expo-document-picker. Behavior parity notes:
   - export envelope: CT.store.exportAll() → {app:'diamond-mind', schemaVersion:4, ...}
   - import accepts v4/v3 directly, legacy v2 via CT.migrate.fromV2,
     REJECTS single-player exports ({scope:'player'}).
   Exposed on window.CT.ioCore. */
(function () {
  'use strict';

  const CT = window.CT;

  // Human labels for the count-confirm summary (verbatim from js/io.js).
  const COUNT_LABELS = {
    players: 'players', assessmentSessions: 'assessments', metricReadings: 'readings',
    games: 'games', battingStatLines: 'batting lines', pitchingAppearances: 'pitching outings',
    fieldingStatLines: 'fielding lines', workloadLogs: 'workload logs',
    dailyCheckIns: 'check-ins', drills: 'drills', programs: 'programs',
    programAssignments: 'assignments', sessionLogs: 'session logs', anthroReadings: 'growth readings'
  };

  // Data version of io.js countSummary: [{ key, label, count }] for non-empty collections.
  function countRows(data) {
    const rows = [];
    Object.keys(COUNT_LABELS).forEach(function (k) {
      const n = Array.isArray(data[k]) ? data[k].length : 0;
      if (n > 0) rows.push({ key: k, label: COUNT_LABELS[k], count: n });
    });
    return rows;
  }

  // Validate + (if needed) migrate a parsed import payload. Throws on bad files.
  // VERBATIM logic from js/io.js prepareImport().
  function prepareImport(data) {
    if (!data || typeof data !== 'object') throw new Error('Not a Diamond Mind export.');
    if (CT.migrate && CT.migrate.isV2(data)) {
      return { data: CT.migrate.fromV2(data), from: 'v2' };
    }
    if (data.scope === 'player') {
      throw new Error('That is a single-player export — full imports need an all-data file.');
    }
    if (!Array.isArray(data.players)) throw new Error('Import is missing a "players" array.');
    if (data.app && data.app !== 'diamond-mind') throw new Error('Unrecognized app "' + data.app + '".');
    // v4 is a strict superset of v3 — accept both (v3 files gain the new fields
    // via factory defaults on importAll/normalize).
    if (data.schemaVersion != null && [3, 4].indexOf(Number(data.schemaVersion)) < 0) {
      throw new Error('Unsupported schema version ' + data.schemaVersion + '.');
    }
    return { data: data, from: 'v' + (data.schemaVersion || 3) };
  }

  // Full export: payload + filename (io.js exportJSON minus the DOM download).
  function buildExport() {
    const payload = CT.store.exportAll();
    return { payload: payload, filename: 'diamond-mind-' + CT.todayISO() + '.json' };
  }

  // Single-player export payload + filename (io.js exportPlayerJSON minus DOM).
  // Returns null when the player is unknown (caller toasts).
  function buildPlayerExport(playerId) {
    const snap = CT.store.playerSnapshot(playerId);
    if (!snap) return null;
    const payload = Object.assign({
      app: 'diamond-mind',
      scope: 'player',
      schemaVersion: CT.store.SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      player: snap.player
    }, snap.removed);
    const slug = String(snap.player.name || 'player').trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'player';
    return { payload: payload, filename: 'diamond-mind-player-' + slug + '-' + CT.todayISO() + '.json' };
  }

  window.CT.ioCore = {
    COUNT_LABELS: COUNT_LABELS,
    countRows: countRows,
    prepareImport: prepareImport,
    buildExport: buildExport,
    buildPlayerExport: buildPlayerExport
  };
})();
