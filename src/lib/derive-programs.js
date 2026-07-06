/* derive-programs.js — TRANSLITERATED programs/drills/generator-wizard logic
   from the web app's rebuild files (views/programs.js, views/drill-library.js,
   views/program-wizard.js). Pure logic over the ported CT core — NO DOM, NO
   React. Plain CommonJS so the node jest suite verifies it directly
   (parity/derive-programs.test.js). */
'use strict';

const CT = require('../core');

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const INT_LABEL = { high: 'High', medium: 'Med', low: 'Low', recovery: 'Recovery' };

// ---------------------------------------------------------------------------
// shared lookups (views/programs.js)
// ---------------------------------------------------------------------------
function activeAssignments() {
  return CT.store.query('programAssignments', function (a) { return a.status !== 'completed'; });
}

function assignmentsFor(programId) {
  return CT.store.where('programAssignments', 'programId', programId)
    .filter(function (a) { return a.status !== 'completed'; });
}

function logsForAssignment(assignmentId) {
  return CT.store.where('sessionLogs', 'assignmentId', assignmentId)
    .slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
}

function adherence(assignment) {
  const prog = CT.store.getById('programs', assignment.programId);
  return CT.programs.adherenceFor(prog, assignment, logsForAssignment(assignment.id));
}

function dowLabel(daysOfWeek) {
  if (!daysOfWeek || !daysOfWeek.length) return 'flexible days';
  return daysOfWeek.slice().sort().map(function (n) { return DOW[n]; }).join(' · ');
}

// Team-wide adherence + per-player bars (adherence chart data).
function teamAdherence() {
  const assigns = activeAssignments();
  let due = 0, done = 0;
  assigns.forEach(function (a) { const adh = adherence(a); due += adh.due; done += adh.done; });
  return { due: due, done: done, pct: due ? Math.round((done / due) * 100) : null };
}

function adherenceBars() {
  const byPlayer = {};
  activeAssignments().forEach(function (a) {
    const adh = adherence(a);
    const p = CT.store.getPlayer(a.playerId);
    if (!p) return;
    byPlayer[p.name] = byPlayer[p.name] || { due: 0, done: 0 };
    byPlayer[p.name].due += adh.due;
    byPlayer[p.name].done += adh.done;
  });
  return Object.keys(byPlayer).map(function (name) {
    const x = byPlayer[name];
    return { name: name, due: x.due, done: x.done, pct: x.due ? Math.round((x.done / x.due) * 100) : 0 };
  });
}

// Adherence bar tone per the final spec: ok ≥75 / warn <75 / danger <50.
function adherenceTone(pct) {
  if (pct == null) return 'neutral';
  return pct >= 75 ? 'ok' : pct >= 50 ? 'warn' : 'danger';
}

// ---------------------------------------------------------------------------
// drills (views/drill-library.js)
// ---------------------------------------------------------------------------
// How many stored programs reference this drill (for delete warnings).
function usageCount(drillId) {
  let n = 0;
  CT.store.all('programs').forEach(function (p) {
    (p.days || []).forEach(function (day) {
      (day.items || []).forEach(function (it) {
        if (it.kind === 'drill' && it.drillId === drillId) n++;
      });
    });
  });
  return n;
}

function parseEquipment(text) {
  return String(text || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
}

// Drill name with seed-catalog fallback (wizard preview may reference a seed
// the coach deleted — commit() self-heals, but the preview must still label it).
function drillName(drillId) {
  const d = CT.store.getDrill(drillId);
  if (d) return d.name;
  const slug = String(drillId).indexOf(CT.seeds.ID_PREFIX) === 0
    ? String(drillId).slice(CT.seeds.ID_PREFIX.length) : null;
  const seed = slug ? CT.seeds.bySlug(slug) : null;
  return seed ? seed.name : 'Drill';
}

// One program/plan item -> display row { text, note, missing, kind }.
function itemLabel(it) {
  if (it.kind === 'drill') {
    const d = CT.store.getDrill(it.drillId);
    let text = d ? d.name : drillName(it.drillId);
    const missing = !d && text === 'Drill';
    if (it.sets) text += ' — ' + it.sets + '×' + (it.reps || '?');
    return { kind: 'drill', text: text, note: it.notes || '', missing: missing };
  }
  return { kind: 'step', text: it.text, note: '', missing: false };
}

// ---------------------------------------------------------------------------
// week × day grid grouping (views/programs.js detailGrid — data form)
// ---------------------------------------------------------------------------
// Weekday labels: the program's first assignment with fixed days wins;
// generated programs fall back to the generator's default pattern.
function patternFor(program) {
  const perWeek = Math.max(1, program.daysPerWeek || 1);
  const withDays = CT.store.where('programAssignments', 'programId', program.id)
    .find(function (a) { return a.daysOfWeek && a.daysOfWeek.length; });
  if (withDays) return withDays.daysOfWeek.slice().sort(function (a, b) { return a - b; });
  if (program.source === 'generated' && CT.generatorData) {
    return CT.generatorData.PATTERNS[perWeek] || null;
  }
  return null;
}

// Content signature per item — deliberately EXCLUDES per-row item ids
// (every day's items carry unique ids, which would defeat week grouping).
function itemSig(it) {
  return it.kind === 'drill'
    ? ['d', it.drillId, it.sets, it.reps, it.notes].join('~')
    : ['s', it.text].join('~');
}

// Groups consecutive identical weeks: [{ from, to, days: [{ label, title,
// intensity, inherit, items }] }] (from/to are 0-based week indices).
// `pattern` — pass undefined to derive via patternFor(program) (stored
// programs) or pass the assignment's daysOfWeek explicitly (wizard preview).
function weekGroups(program, pattern) {
  const weeks = Math.max(1, program.weeks || 1);
  const perWeek = Math.max(1, program.daysPerWeek || 1);
  const pat = pattern !== undefined ? pattern : patternFor(program);
  function dayLabelFor(d) {
    return pat && pat[d] != null ? DOW[pat[d]] : 'Day ' + (d + 1);
  }

  const weekDays = [], weekSig = [];
  for (let w = 0; w < weeks; w++) {
    const days = [];
    const sig = [];
    for (let d = 0; d < perWeek; d++) {
      const own = (program.days || []).find(function (x) {
        return x.weekIndex === w && x.dayIndex === d && (x.items || []).length;
      });
      const day = CT.programs.dayFor(program, w, d);
      const items = day && day.items ? day.items : [];
      sig.push([day && day.title, day && day.intensity, items.map(itemSig).join('|')].join('#'));
      days.push({
        label: dayLabelFor(d),
        title: (day && day.title) || '',
        intensity: (day && day.intensity) || null,
        inherit: !own,
        items: items,
      });
    }
    weekDays.push(days);
    weekSig.push(sig.join('|'));
  }

  const groups = [];
  let w = 0;
  while (w < weeks) {
    let end = w;
    while (end + 1 < weeks && weekSig[end + 1] === weekSig[w]) end++;
    groups.push({ from: w, to: end, days: weekDays[w] });
    w = end + 1;
  }
  return groups;
}

// Structured program description (views/programs.js descriptionHtml): the
// why-line becomes a callout, SAFETY lines become rows, the rest a paragraph.
function descriptionParts(description) {
  const raw = String(description || '');
  if (!raw.trim()) return { why: '', safety: [], rest: '' };
  const lines = raw.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  let why = '';
  const safety = [], rest = [];
  lines.forEach(function (l) {
    if (l.indexOf('Why this program:') === 0) why = l;
    else if (l.indexOf('SAFETY:') === 0) safety.push(l.slice('SAFETY:'.length).trim());
    else rest.push(l);
  });
  return { why: why, safety: safety, rest: rest.join(' ') };
}

// ---------------------------------------------------------------------------
// generator wizard helpers (views/program-wizard.js)
// ---------------------------------------------------------------------------
// Pitch Smart preflight for the start date. Returns null when unconstrained,
// else { date, verdict, why }. restEligibleInDays counts a SAME-DAY outing's
// rest requirement too (daysUntilEligible starts the day after the outing).
function minStartDate(player, goal) {
  if (!goal || goal.type !== 'throwing' || !CT.model.isPitcher(player)) return null;
  const verdict = CT.pitchsmart.evaluate(player, CT.store.byPlayer('workloadLogs', player.id));
  const restDays = verdict.restEligibleInDays || 0;
  if (restDays > 0) {
    const p = CT.todayISO().split('-');
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + restDays);
    const tz = d.getTimezoneOffset() * 60000;
    const date = new Date(d - tz).toISOString().slice(0, 10);
    // Spell out the rest requirement explicitly — the verdict's first reason
    // doesn't cover a same-day outing (rest starts tomorrow).
    const lo = verdict.lastOuting;
    const why = lo
      ? 'Threw ' + lo.pitches + ' pitches ' + (lo.daysSince === 0 ? 'today' : 'on ' + CT.formatDate(lo.date)) +
        ' — requires ' + CT.plural(lo.restNeeded, 'rest day') + '.'
      : String(verdict.reasons[0] || 'Resting.');
    return { date: date, verdict: verdict, why: why };
  }
  return null;
}

// The reveal ring's driving percentile (from the plan's stamped generatorMeta).
// Returns { pct, label } or null (no assessed numbers → readiness framing).
function revealPct(plan) {
  const p = (plan.program.generatorMeta && plan.program.generatorMeta.percentiles) || {};
  const domain = plan.goal && plan.goal.domain;
  const candidates = domain === 'hitting'
    ? [['exitVeloMax', 'Exit velo'], ['batSpeed', 'Bat speed']]
    : domain === 'throwing'
      ? [['fastballVelo', 'Throw velo'], ['maxThrowDist', 'Long toss']]
      : [];
  for (let i = 0; i < candidates.length; i++) {
    const key = candidates[i][0];
    if (p[key] != null) return { pct: p[key], label: candidates[i][1] };
  }
  return null;
}

// In-season toggle hint copy (honest per-domain wording from the web wizard).
function inSeasonHint(goal) {
  return goal && goal.domain === 'throwing'
    ? ' — max-intent throwing (pull-downs, weighted balls) locks; arm care and return-to-throw stay available.'
    : ' — uses the in-season maintenance dosing where one exists; overload bats and weighted balls stay locked.';
}

module.exports = {
  DOW: DOW,
  INT_LABEL: INT_LABEL,
  activeAssignments: activeAssignments,
  assignmentsFor: assignmentsFor,
  logsForAssignment: logsForAssignment,
  adherence: adherence,
  dowLabel: dowLabel,
  teamAdherence: teamAdherence,
  adherenceBars: adherenceBars,
  adherenceTone: adherenceTone,
  usageCount: usageCount,
  parseEquipment: parseEquipment,
  drillName: drillName,
  itemLabel: itemLabel,
  patternFor: patternFor,
  itemSig: itemSig,
  weekGroups: weekGroups,
  descriptionParts: descriptionParts,
  minStartDate: minStartDate,
  revealPct: revealPct,
  inSeasonHint: inSeasonHint,
};
