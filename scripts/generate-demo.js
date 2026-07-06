/* generate-demo.js — builds src/dev/demo-state.json: a small, realistic demo
   store used ONLY when EXPO_PUBLIC_DEMO=1 and the storage key is empty (dev /
   screenshots). Runs the real core in node (in-memory kv adapter), inserts the
   fixture through the normal factories/validators, then dumps the raw
   localStorage payload — so the file is always schema-correct (v4).
   Regenerate with: node scripts/generate-demo.js */
'use strict';

const fs = require('fs');
const path = require('path');

const CT = require('../src/core');

function iso(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

CT.store.load();
CT.seeds.ensure();
CT.store.updateSettings({ orgName: 'Diamond Mind BC', coachName: 'Coach Z', lessonFocusDefault: 'hitting' });

// ---- roster -----------------------------------------------------------------
const yearFor = (age) => new Date().getFullYear() - age;
const p = {
  cole: CT.store.insert('players', CT.model.Player({
    id: 'plr_demo_cole', name: 'Cole Ramsey', birthdate: `${yearFor(15)}-03-14`,
    positions: ['P', 'SS'], bats: 'R', throws: 'R', jersey: '21' })),
  jax: CT.store.insert('players', CT.model.Player({
    id: 'plr_demo_jax', name: 'Jaxon Lee', birthdate: `${yearFor(13)}-06-02`,
    positions: ['P', '3B'], bats: 'R', throws: 'R', jersey: '7' })),
  theo: CT.store.insert('players', CT.model.Player({
    id: 'plr_demo_theo', name: 'Theo Alvarez', birthdate: `${yearFor(12)}-09-21`,
    positions: ['OF'], bats: 'L', throws: 'R', jersey: '4' })),
  mason: CT.store.insert('players', CT.model.Player({
    id: 'plr_demo_mason', name: 'Mason Brooks', birthdate: `${yearFor(14)}-01-08`,
    positions: ['C', '1B'], bats: 'R', throws: 'R', jersey: '12' })),
};

CT.store.append('anthroReadings', { playerId: p.cole.id, date: iso(-30), heightIn: 70, weightLb: 155 });
CT.store.append('anthroReadings', { playerId: p.jax.id, date: iso(-30), heightIn: 65, weightLb: 128 });

// ---- workload: Jaxon red arm (70 pitches 2 days ago), Cole cleared ------------
CT.store.append('workloadLogs', CT.model.WorkloadLog({
  playerId: p.jax.id, date: iso(-2), pitches: 70, outs: 12, type: 'game' }));
CT.store.append('workloadLogs', CT.model.WorkloadLog({
  playerId: p.cole.id, date: iso(-8), pitches: 45, outs: 9, type: 'game' }));

// ---- pain check-in: Theo -------------------------------------------------------
CT.store.append('dailyCheckIns', CT.model.DailyCheckIn({
  playerId: p.theo.id, date: iso(-3), painLevel: 4, armPain: true, painLocation: 'elbow', soreness: 3 }));

// ---- assessments: Cole (two sessions → deltas + trends + tool grades) ---------
const a0 = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
  id: 'as_demo_0', playerId: p.cole.id, date: iso(-45), modules: ['hitting', 'throwing', 'speed'] }));
[['exitVeloMax', 84], ['batSpeed', 62], ['fastballVelo', 74], ['sixtyYard', 7.6]].forEach(([k, v]) =>
  CT.store.append('metricReadings', CT.model.MetricReading({
    playerId: p.cole.id, assessmentSessionId: a0.id, metricKey: k, value: v, date: iso(-45), source: 'assessment' })));
const a1 = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
  id: 'as_demo_1', playerId: p.cole.id, date: iso(-6), modules: ['hitting', 'throwing', 'speed'] }));
[['exitVeloMax', 88], ['batSpeed', 66], ['fastballVelo', 77], ['sixtyYard', 7.4]].forEach(([k, v]) =>
  CT.store.append('metricReadings', CT.model.MetricReading({
    playerId: p.cole.id, assessmentSessionId: a1.id, metricKey: k, value: v, date: iso(-6), source: 'assessment' })));

// Mason: one pop-time reading so the catcher has a tool row.
const a2 = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
  id: 'as_demo_2', playerId: p.mason.id, date: iso(-10), modules: ['fielding'] }));
CT.store.append('metricReadings', CT.model.MetricReading({
  playerId: p.mason.id, assessmentSessionId: a2.id, metricKey: 'popTime', value: 2.25, basePath: 60, date: iso(-10), source: 'assessment' }));

// ---- program + assignment (due today, adherence mid) --------------------------
const prog = CT.store.insert('programs', CT.model.Program({
  id: 'prg_demo_arm', name: 'Arm Care + Long Toss', type: 'throwing', weeks: 6,
  days: [
    { weekIndex: 0, dayIndex: 0, title: 'Bands + long toss', intensity: 'medium',
      items: [{ kind: 'step', text: 'J-bands warm-up' }, { kind: 'step', text: 'Long toss to 120 ft' }, { kind: 'step', text: 'Recovery stretch' }] },
    { weekIndex: 0, dayIndex: 1, title: 'Light catch', intensity: 'low',
      items: [{ kind: 'step', text: 'Easy catch 60 ft' }] },
  ],
}));
CT.store.insert('programAssignments', CT.model.ProgramAssignment({
  id: 'asg_demo_1', playerId: p.cole.id, programId: prog.id,
  startDate: iso(-14), daysOfWeek: [0, 1, 2, 3, 4, 5, 6], status: 'active' }));
[-14, -12, -9, -7, -4].forEach((d, i) =>
  CT.store.insert('sessionLogs', CT.model.SessionLog({
    id: `sl_demo_p${i}`, playerId: p.cole.id, assignmentId: 'asg_demo_1', date: iso(d), rpe: 5, throws: 25 })));

// ---- lessons ------------------------------------------------------------------
const lesson = CT.store.insert('sessionLogs', CT.model.SessionLog({
  id: 'sl_demo_lesson', playerId: p.theo.id, focus: 'hitting', date: iso(-1),
  notes: 'Tee work — stay inside the ball', ratingDelta: 0.5 }));
CT.store.append('metricReadings', CT.model.MetricReading({
  playerId: p.theo.id, sessionLogId: lesson.id, metricKey: 'exitVeloMax', value: 61,
  context: 'tee', source: 'session', date: iso(-1) }));

// ---- a game w/ lines ------------------------------------------------------------
const game = CT.store.insert('games', CT.model.Game({
  id: 'gm_demo_1', date: iso(-5), opponent: 'River Hawks', homeAway: 'home', scoreFor: 6, scoreAgainst: 3 }));
CT.store.insert('battingStatLines', CT.model.BattingStatLine({
  playerId: p.theo.id, gameId: game.id, pa: 4, ab: 3, h: 2, b2: 1, bb: 1, rbi: 2, r: 1 }));
CT.store.insert('pitchingAppearances', CT.model.PitchingAppearance({
  playerId: p.jax.id, gameId: game.id, outs: 12, h: 4, r: 2, er: 1, bb: 1, so: 6, pitches: 70, strikes: 44, bf: 17 }));
CT.store.insert('fieldingStatLines', CT.model.FieldingStatLine({
  playerId: p.mason.id, gameId: game.id, position: 'C', po: 8, a: 1, e: 0 }));

// ---- dump ------------------------------------------------------------------------
const raw = globalThis.localStorage.getItem(CT.store.KEY);
const out = path.join(__dirname, '..', 'src', 'dev', 'demo-state.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(JSON.parse(raw), null, 2));
console.log('Wrote', out, '—', raw.length, 'bytes;',
  CT.store.all('players').length, 'players,',
  CT.store.all('sessionLogs').length, 'session logs,',
  CT.store.all('drills').length, 'drills.');
