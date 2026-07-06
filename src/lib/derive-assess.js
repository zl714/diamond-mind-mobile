/* derive-assess.js — TRANSLITERATED assessment logic from the web app's
   views/assess.js (an IIFE rebuild file — logic mirrored line-for-line where
   possible, returning data instead of HTML). Pure logic over the ported CT
   core — NO DOM, NO React. Plain CommonJS so the node jest suite verifies it
   directly (parity/derive-assess.test.js). */
'use strict';

const CT = require('../core');

// ---------------------------------------------------------------------------
// constants (views/assess.js top)
// ---------------------------------------------------------------------------
const SESSION_TYPES = [
  { value: 'assessment', label: 'Assessment' },
  { value: 'showcase', label: 'Showcase' },
  { value: 'practice', label: 'Practice' },
];

// Context each metric is captured in during a standard assessment.
const ASSESS_CTX = {
  exitVeloMax: 'tee', batSpeed: 'tee', fastballVelo: 'bullpen',
  maxThrowDist: 'practice', sixtyYard: 'test', thirtyYard: 'test',
  homeToFirst: 'test', popTime: 'practice',
};

// Age bands where the 30-yard dash is the default speed test (younger kids).
const THIRTY_DEFAULT_BANDS = ['9-10U', '11-12U'];

// ---------------------------------------------------------------------------
// wizard state factory (newWiz)
// ---------------------------------------------------------------------------
function newWiz(playerId) {
  const settings = CT.store.getSettings();
  const players = CT.store.getPlayers();
  const pid = playerId && CT.store.getPlayer(playerId) ? playerId : players[0] && players[0].id;
  const w = {
    step: 1,
    playerId: pid,
    date: CT.todayISO(),
    type: 'assessment',
    device: 'device',
    modules: {},
    speedKey: null, // resolved per player band in step 3 if unset
    basePath: '60',
    values: {}, // metricKey -> raw string
    moduleNotes: { hitting: '', fielding: '' },
    heightIn: '',
    weightLb: '',
  };
  (settings.assessPreset || []).forEach(function (id) {
    if (CT.model.ASSESS_MODULE_BY_ID[id]) w.modules[id] = true;
  });
  if (settings.speedDefault) w.speedKey = settings.speedDefault;
  return w;
}

function defaultSpeedKey(player, override) {
  if (override) return override;
  const band = CT.model.bandFor(player);
  return band && THIRTY_DEFAULT_BANDS.indexOf(band) >= 0 ? 'thirtyYard' : 'sixtyYard';
}

function activeModuleIds(wiz) {
  return CT.model.ASSESS_MODULES.filter(function (m) { return wiz.modules[m.id]; })
    .map(function (m) { return m.id; });
}

// ---------------------------------------------------------------------------
// shared formatting / percentile helpers
// ---------------------------------------------------------------------------
function fmtVal(v) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  return String(Math.round(Number(v) * 100) / 100);
}

// Previous non-voided reading of the same metric strictly before `r`.
function previousReading(r) {
  const rows = CT.store.byPlayer('metricReadings', r.playerId).filter(function (x) {
    return x.metricKey === r.metricKey && !x.voided && x.id !== r.id &&
      (x.date < r.date || (x.date === r.date && (x.createdAt || '') < (r.createdAt || '')));
  });
  if (!rows.length) return null;
  rows.sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return (a.createdAt || '') < (b.createdAt || '') ? -1 : 1;
  });
  return rows[rows.length - 1];
}

// Delta vs previous reading — improvement is 'ok' EVEN when the number went
// down on a lower-is-better metric (a faster 60 is progress).
// Returns { kind: 'first'|'zero'|'delta', text, tone, improved? }.
function deltaFor(r, m) {
  const prev = previousReading(r);
  if (!prev) return { kind: 'first', text: 'first', tone: 'neutral' };
  const net = Math.round((r.value - prev.value) * 100) / 100;
  if (net === 0) return { kind: 'zero', text: '±0', tone: 'neutral' };
  const improved = m.lowerBetter ? net < 0 : net > 0;
  const sign = net > 0 ? '+' : '−'; // real minus
  return {
    kind: 'delta',
    text: sign + Math.abs(net) + (m.unit ? ' ' + m.unit : ''),
    tone: improved ? 'ok' : 'danger',
    improved: improved,
  };
}

function readingsForSession(session) {
  return CT.store.byPlayer('metricReadings', session.playerId)
    .filter(function (r) { return r.assessmentSessionId === session.id && !r.voided; });
}

// Module ids for a session (legacy sessions derive from what was measured).
function moduleIdsFor(session) {
  let ids = session.modules && session.modules.length ? session.modules.slice() : [];
  if (!ids.length) {
    readingsForSession(session).forEach(function (r) {
      const mod = CT.model.moduleForMetric(r.metricKey);
      if (mod && ids.indexOf(mod) < 0) ids.push(mod);
    });
  }
  return ids;
}

// Catalog order so receipt rows group hitting -> throwing -> speed -> fielding.
function sortReadings(rows) {
  const order = {};
  CT.model.METRIC_CATALOG.forEach(function (m, i) { order[m.key] = i; });
  return rows.slice().sort(function (a, b) { return (order[a.metricKey] || 0) - (order[b.metricKey] || 0); });
}

// Percentile for one reading vs the player's CURRENT band (band derived at
// read time from the birthdate — NEVER stored).
function pctFor(player, key, value) {
  const band = CT.model.bandFor(player);
  if (!band) return null;
  return CT.benchmarks.percentileFor(band, key, value);
}

// Receipt ring row: average percentile per module (null when no benchmarked
// readings landed in that module).
function modulePcts(session) {
  const player = CT.store.getPlayer(session.playerId);
  const readings = readingsForSession(session);
  return moduleIdsFor(session).map(function (id) {
    const m = CT.model.ASSESS_MODULE_BY_ID[id];
    const pcts = [];
    readings.forEach(function (r) {
      if (CT.model.moduleForMetric(r.metricKey) !== id) return;
      const pct = player ? pctFor(player, r.metricKey, r.value) : null;
      if (pct != null) pcts.push(pct);
    });
    const avg = pcts.length ? Math.round(pcts.reduce(function (s, x) { return s + x; }, 0) / pcts.length) : null;
    return { id: id, label: m ? m.label : id, pct: avg, n: pcts.length };
  });
}

// Live percentile preview for a wizard input. Returns one of:
// { state: 'empty', hasBench } | { state: 'range', min, max, unit }
// | { state: 'trend' } | { state: 'pct', pct, band }
function previewFor(player, key, raw) {
  const band = CT.model.bandFor(player);
  const m = CT.model.metric(key);
  const hasBench = !!(band && CT.benchmarks.get(band, key));
  if (raw == null || raw === '' || !Number.isFinite(Number(raw))) {
    return { state: 'empty', hasBench: hasBench, band: band };
  }
  const v = Number(raw);
  if (m.range && (v < m.range[0] || v > m.range[1])) {
    return { state: 'range', min: m.range[0], max: m.range[1], unit: m.unit };
  }
  if (!hasBench) return { state: 'trend', band: band };
  const pct = CT.benchmarks.percentileFor(band, key, v);
  return pct != null ? { state: 'pct', pct: pct, band: band } : { state: 'trend', band: band };
}

// ---------------------------------------------------------------------------
// save (transliterated saveWizard — validation + writes, no routing/toasts)
// Returns { ok:false, error } or { ok:true, session, readings, warnings }.
// ---------------------------------------------------------------------------
function saveAssessment(wiz) {
  const player = CT.store.getPlayer(wiz.playerId);
  if (!player) return { ok: false, error: 'Pick a player.' };
  const mods = activeModuleIds(wiz);
  if (!mods.length) return { ok: false, error: 'Pick at least one module.' };

  // Which metric keys are actually in play this session?
  const keys = [];
  mods.forEach(function (id) {
    const mod = CT.model.ASSESS_MODULE_BY_ID[id];
    if (id === 'speed') { keys.push(defaultSpeedKey(player, wiz.speedKey)); keys.push('homeToFirst'); }
    else if (id !== 'body') mod.metrics.forEach(function (k) { keys.push(k); });
  });

  const readings = [];
  const warnings = [];
  let firstError = null;
  keys.forEach(function (key) {
    if (firstError) return;
    const raw = wiz.values[key];
    if (raw == null || raw === '') return; // blank = not measured today
    const m = CT.model.metric(key);
    const reading = {
      playerId: player.id,
      metricKey: key,
      value: Number(raw),
      unit: m.unit,
      aggregation: 'max',
      context: ASSESS_CTX[key] || (m.contexts && m.contexts[m.contexts.length - 1]) || 'test',
      device: wiz.device,
      confidence: wiz.device === 'device' ? 'high' : 'med',
      basePath: key === 'popTime' ? Number(wiz.basePath) || null : null,
      source: 'assessment',
      date: wiz.date,
    };
    const v = CT.model.validateMetricReading(reading, player);
    if (!v.ok) { firstError = v.errors[0]; return; }
    v.warnings.forEach(function (w) { warnings.push(w); });
    readings.push(reading);
  });
  if (firstError) return { ok: false, error: firstError };

  const h = mods.indexOf('body') >= 0 ? String(wiz.heightIn || '').trim() : '';
  const w = mods.indexOf('body') >= 0 ? String(wiz.weightLb || '').trim() : '';
  if (!readings.length && !h && !w) return { ok: false, error: 'Enter at least one measurement.' };

  const moduleNotes = {};
  ['hitting', 'fielding'].forEach(function (id) {
    if (mods.indexOf(id) >= 0 && (wiz.moduleNotes[id] || '').trim()) moduleNotes[id] = wiz.moduleNotes[id].trim();
  });

  const session = CT.store.insert('assessmentSessions', {
    playerId: player.id, date: wiz.date, type: wiz.type, modules: mods, moduleNotes: moduleNotes,
  });
  readings.forEach(function (r) {
    CT.store.append('metricReadings', Object.assign({ assessmentSessionId: session.id }, r));
  });
  if (h || w) {
    CT.store.append('anthroReadings', {
      playerId: player.id, date: wiz.date,
      heightIn: h ? Number(h) : null, weightLb: w ? Number(w) : null,
    });
  }

  // Remember the coach's workflow for next time (assessPreset).
  CT.store.updateSettings({ assessPreset: mods, speedDefault: wiz.speedKey || defaultSpeedKey(player) });

  return { ok: true, session: session, readings: readings.length, warnings: warnings };
}

// ---------------------------------------------------------------------------
// lists / tiles
// ---------------------------------------------------------------------------
function byDateCreatedDesc(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1;
}

function sessionsSorted(playerId) {
  const rows = playerId
    ? CT.store.byPlayer('assessmentSessions', playerId)
    : CT.store.all('assessmentSessions');
  return rows.slice().sort(byDateCreatedDesc);
}

function overviewTiles() {
  const players = CT.store.getPlayers();
  const sessions = CT.store.all('assessmentSessions');
  const readingCount = CT.store.all('metricReadings').filter(function (r) { return !r.voided; }).length;
  const assessed = players.filter(function (p) {
    return CT.store.byPlayer('assessmentSessions', p.id).length > 0;
  }).length;
  return { sessions: sessions.length, readings: readingCount, assessed: assessed, players: players.length };
}

// Latest non-voided reading per catalog metric for one player.
function latestValues(player) {
  const rows = [];
  CT.model.METRIC_CATALOG.forEach(function (m) {
    const r = CT.store.latestMetric(player.id, m.key);
    if (r) rows.push(r);
  });
  return rows;
}

// Anthro row saved alongside a body-module session (same-date latest).
function anthroForSession(session) {
  if ((session.modules || []).indexOf('body') < 0) return null;
  const rows = CT.store.byPlayer('anthroReadings', session.playerId)
    .filter(function (a) { return a.date === session.date; });
  return rows.length ? rows[rows.length - 1] : null;
}

module.exports = {
  SESSION_TYPES: SESSION_TYPES,
  ASSESS_CTX: ASSESS_CTX,
  THIRTY_DEFAULT_BANDS: THIRTY_DEFAULT_BANDS,
  newWiz: newWiz,
  defaultSpeedKey: defaultSpeedKey,
  activeModuleIds: activeModuleIds,
  fmtVal: fmtVal,
  previousReading: previousReading,
  deltaFor: deltaFor,
  readingsForSession: readingsForSession,
  moduleIdsFor: moduleIdsFor,
  sortReadings: sortReadings,
  pctFor: pctFor,
  modulePcts: modulePcts,
  previewFor: previewFor,
  saveAssessment: saveAssessment,
  sessionsSorted: sessionsSorted,
  overviewTiles: overviewTiles,
  latestValues: latestValues,
  anthroForSession: anthroForSession,
};
