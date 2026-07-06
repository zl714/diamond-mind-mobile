/* derive-armsafety.js — TRANSLITERATED Pitch Smart / arm-safety console logic
   from the web app's rebuild file (views/armsafety.js). Pure logic over the
   ported CT core (CT.pitchsmart does the hard-rule math; this module supplies
   the console's list/flag/chart-data shaping) — NO DOM, NO React. Plain
   CommonJS so the node jest suite verifies it directly
   (parity/derive-armsafety.test.js).
   Mutations (log outing / check-in insert) stay in the screens per the
   derive-programs.js / stage3-kit.tsx convention — this module only computes
   read-side derivations. */
'use strict';

const CT = require('../core');

// A player belongs on the console if they pitch OR have any logged workload.
function consolePlayers() {
  return CT.store.getPlayers().filter(function (p) {
    return CT.model.isPitcher(p) || CT.store.byPlayer('workloadLogs', p.id).length > 0;
  });
}

function latestCheckIn(playerId) {
  const rows = CT.store.byPlayer('dailyCheckIns', playerId);
  if (!rows.length) return null;
  return rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-1)[0];
}

// Arm-pain reported at/above this 0-10 level (or soreness >= 8) flags the console.
const PAIN_THRESHOLD = 3;
function painFlagged(c) {
  return !!(c && (c.armPain || (c.soreness != null && c.soreness >= 8)));
}

// The big "Cleared to Pitch?" flag copy (color + glyph + text — never color alone).
function flagCopy(v) {
  if (v.status === 'red') {
    return {
      head: 'NOT CLEARED TO PITCH',
      sub: v.daysUntilEligible > 0
        ? 'Resting — eligible in ' + CT.plural(v.daysUntilEligible, 'day') + '.'
        : (v.remainingToday <= 0 ? 'Daily pitch limit reached.' : 'Workload rule triggered.'),
    };
  }
  if (v.status === 'yellow') {
    return { head: 'CLEARED — WITH CAUTION', sub: 'Within limits, but workload signals warrant a close eye.' };
  }
  return { head: 'CLEARED TO PITCH', sub: 'Within all Pitch Smart rest and workload limits.' };
}

function painBanner(player) {
  const c = latestCheckIn(player.id);
  if (!c || !c.armPain) return null;
  return {
    date: c.date,
    location: c.painLocation || '',
    text: 'Per youth-safety protocol, hold throwing and recommend a medical/clinician evaluation before return.',
  };
}

// Team safety summary strip (views/armsafety.js summaryStrip).
function summaryStrip(players) {
  let green = 0, yellow = 0, red = 0;
  players.forEach(function (p) {
    const s = CT.pitchsmart.evaluate(p, CT.store.byPlayer('workloadLogs', p.id)).status;
    if (s === 'red') red++; else if (s === 'yellow') yellow++; else green++;
  });
  return { total: players.length, green: green, yellow: yellow, red: red };
}

// ---------------------------------------------------------------------------
// Workload chart data (views/armsafety.js buildChartSpec, needsRestOn) —
// returns plain arrays a RN SVG chart can draw directly (no Chart.js).
// ---------------------------------------------------------------------------
function dayDiff(aISO, bISO) {
  return Math.round((new Date(aISO + 'T00:00:00') - new Date(bISO + 'T00:00:00')) / 86400000);
}
function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}
function bucketFor(type) {
  if (type === 'game') return 'game';
  if (type === 'bullpen') return 'bullpen';
  return 'other';
}

function needsRestOn(byDay, band, date) {
  const days = Object.keys(byDay).sort();
  for (let i = 0; i < days.length; i++) {
    const o = days[i];
    const rest = CT.pitchsmart.restRequired(band, byDay[o]);
    const gap = dayDiff(date, o);
    if (gap >= 1 && gap <= rest) return true;
  }
  return false;
}

function buildWorkloadChart(player, v, logs) {
  const byDay = CT.pitchsmart.pitchesByDay(logs); // {date: pitches} pitching days only

  const buckets = {}; // date -> {game,bullpen,other}
  logs.forEach(function (l) {
    const d = l.date;
    buckets[d] = buckets[d] || { game: 0, bullpen: 0, other: 0 };
    buckets[d][bucketFor(l.type)] += Number(l.pitches) || 0;
  });

  const dateSet = {};
  Object.keys(buckets).forEach(function (d) { dateSet[d] = true; });
  Object.keys(byDay).forEach(function (d) {
    const rest = CT.pitchsmart.restRequired(v.ageBand, byDay[d]);
    for (let i = 1; i <= rest; i++) dateSet[addDays(d, i)] = true;
  });

  let dates = Object.keys(dateSet).sort();
  if (dates.length > 30) dates = dates.slice(dates.length - 30); // mobile-friendly cap

  let yMax = v.dailyMax;
  dates.forEach(function (d) {
    const b = buckets[d];
    if (b) yMax = Math.max(yMax, b.game + b.bullpen + b.other);
  });

  const points = dates.map(function (d) {
    const b = buckets[d] || { game: 0, bullpen: 0, other: 0 };
    const pitchedToday = (byDay[d] || 0) > 0;
    const rest = !pitchedToday && dateSet[d] && needsRestOn(byDay, v.ageBand, d);
    const a = CT.pitchsmart.computeACWR(byDay, d);
    return {
      date: d,
      label: CT.formatDate(d),
      game: b.game,
      bullpen: b.bullpen,
      other: b.other,
      total: b.game + b.bullpen + b.other,
      rest: rest,
      acwr: a.ratio != null ? Number(a.ratio.toFixed(2)) : null,
    };
  });

  return { points: points, yMax: yMax };
}

module.exports = {
  PAIN_THRESHOLD: PAIN_THRESHOLD,
  consolePlayers: consolePlayers,
  latestCheckIn: latestCheckIn,
  painFlagged: painFlagged,
  flagCopy: flagCopy,
  painBanner: painBanner,
  summaryStrip: summaryStrip,
  buildWorkloadChart: buildWorkloadChart,
};
