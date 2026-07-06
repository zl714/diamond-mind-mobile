/* derive-stage3.test.js — behavioural spec for the stage-3 transliterated
   derivation layers (src/lib/derive-assess.js + src/lib/derive-programs.js)
   on a frozen-clock fixture. Mirrors web views/assess.js, views/programs.js,
   views/drill-library.js and views/program-wizard.js logic. */
'use strict';

const { freeze, TODAY } = require('./freeze');

freeze(); // BEFORE the core loads

const CT = require('../src/core');
const dA = require('../src/lib/derive-assess');
const dP = require('../src/lib/derive-programs');

function iso(daysFromToday) {
  const d = new Date(TODAY + 'T12:00:00');
  d.setDate(d.getDate() + daysFromToday);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

let velo15; // generated plan reused across generator specs

beforeAll(() => {
  CT.store.load();
  CT.seeds.ensure();

  // 15yo pitcher with assessed numbers (velocity-eligible), red arm TODAY.
  CT.store.insert('players', CT.model.Player({
    id: 'plr_s3_p15', name: 'Vic Velo', birthdate: '2011-03-01', positions: ['P'] }));
  // 12yo (30-yard default band, thr-velo locked <13).
  CT.store.insert('players', CT.model.Player({
    id: 'plr_s3_y12', name: 'Kid Twelve', birthdate: '2014-05-01', positions: ['SS'] }));
  // Catcher (pop time eligible).
  CT.store.insert('players', CT.model.Player({
    id: 'plr_s3_c', name: 'Cat Catcher', birthdate: '2012-06-01', positions: ['C'] }));

  // Vic: two assessments so deltas exist. Older 60yd is SLOWER (higher).
  const s0 = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
    id: 'as_s3_0', playerId: 'plr_s3_p15', date: iso(-60), modules: ['hitting', 'speed'] }));
  [['exitVeloMax', 84], ['sixtyYard', 7.9]].forEach(([k, v]) =>
    CT.store.append('metricReadings', CT.model.MetricReading({
      playerId: 'plr_s3_p15', assessmentSessionId: s0.id, metricKey: k, value: v,
      date: iso(-60), source: 'assessment' })));
  const s1 = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
    id: 'as_s3_1', playerId: 'plr_s3_p15', date: iso(-10), modules: ['hitting', 'throwing', 'speed'] }));
  [['exitVeloMax', 88], ['fastballVelo', 72], ['maxThrowDist', 250], ['sixtyYard', 7.6]].forEach(([k, v]) =>
    CT.store.append('metricReadings', CT.model.MetricReading({
      playerId: 'plr_s3_p15', assessmentSessionId: s1.id, metricKey: k, value: v,
      date: iso(-10), source: 'assessment' })));

  // Vic threw 70 pitches TODAY → same-day outing, rest starts tomorrow.
  CT.store.append('workloadLogs', CT.model.WorkloadLog({
    playerId: 'plr_s3_p15', date: iso(0), pitches: 70, outs: 9, type: 'game' }));

  // Program + assignment for adherence math (daily, started 2 weeks ago).
  CT.store.insert('programs', CT.model.Program({
    id: 'prg_s3_1', name: 'Adherence Block', type: 'custom', weeks: 4, daysPerWeek: 2,
    days: [
      { weekIndex: 0, dayIndex: 0, title: 'A', intensity: 'medium',
        items: [{ id: 'it1', kind: 'step', text: 'Bands' }] },
      { weekIndex: 0, dayIndex: 1, title: 'B', intensity: 'low',
        items: [{ id: 'it2', kind: 'step', text: 'Sprints' }] },
      // Week 3 has its own DIFFERENT day 0 → breaks week grouping there.
      { weekIndex: 2, dayIndex: 0, title: 'A+', intensity: 'high',
        items: [{ id: 'it3', kind: 'step', text: 'Test day' }] },
    ],
  }));
  CT.store.insert('programAssignments', CT.model.ProgramAssignment({
    id: 'asg_s3_1', playerId: 'plr_s3_p15', programId: 'prg_s3_1',
    startDate: iso(-14), daysOfWeek: [1, 4], status: 'active' }));
  CT.store.insert('sessionLogs', CT.model.SessionLog({
    id: 'sl_s3_1', playerId: 'plr_s3_p15', assignmentId: 'asg_s3_1', date: iso(-13) }));
  CT.store.insert('sessionLogs', CT.model.SessionLog({
    id: 'sl_s3_dup', playerId: 'plr_s3_p15', assignmentId: 'asg_s3_1', date: iso(-13) })); // same-day dupe

  // A custom drill used by the program below (usageCount).
  CT.store.insert('drills', CT.model.Drill({ id: 'drl_s3_x', name: 'Custom Tee', category: 'hitting' }));
  CT.store.insert('programs', CT.model.Program({
    id: 'prg_s3_2', name: 'Drill User', type: 'hitting', weeks: 1, daysPerWeek: 1,
    days: [{ weekIndex: 0, dayIndex: 0, title: '', items: [
      { id: 'du1', kind: 'drill', drillId: 'drl_s3_x', sets: 3, reps: 8, notes: '' },
      { id: 'du2', kind: 'drill', drillId: 'drl_s3_x', sets: null, reps: null, notes: '' },
    ] }] }));

  // Generate a real velocity plan for Vic (why-line / reveal / grouping).
  const player = CT.store.getPlayer('plr_s3_p15');
  velo15 = CT.generator.generate(player, {
    goalId: 'thr-velo', startDate: iso(7), inSeason: false,
    confirmations: { maturityConfirmed: true, painFree: true },
  });
});

// ---------------------------------------------------------------------------
// derive-assess
// ---------------------------------------------------------------------------
describe('assess: previousReading + deltaFor', () => {
  test('previousReading finds the strictly-earlier reading', () => {
    const rows = dA.readingsForSession(CT.store.getById('assessmentSessions', 'as_s3_1'));
    const ev = rows.find((r) => r.metricKey === 'exitVeloMax');
    const prev = dA.previousReading(ev);
    expect(prev.value).toBe(84);
    expect(prev.date).toBe(iso(-60));
  });

  test('higher-is-better improvement is ok-toned with a + sign', () => {
    const rows = dA.readingsForSession(CT.store.getById('assessmentSessions', 'as_s3_1'));
    const ev = rows.find((r) => r.metricKey === 'exitVeloMax');
    const d = dA.deltaFor(ev, CT.model.metric('exitVeloMax'));
    expect(d).toEqual({ kind: 'delta', text: '+4 mph', tone: 'ok', improved: true });
  });

  test('lower-is-better improvement (faster 60) is ok-toned with a real minus', () => {
    const rows = dA.readingsForSession(CT.store.getById('assessmentSessions', 'as_s3_1'));
    const sx = rows.find((r) => r.metricKey === 'sixtyYard');
    const d = dA.deltaFor(sx, CT.model.metric('sixtyYard'));
    expect(d.tone).toBe('ok');
    expect(d.improved).toBe(true);
    expect(d.text).toBe('−0.3 sec'); // − U+2212
  });

  test('first reading has no delta', () => {
    const rows = dA.readingsForSession(CT.store.getById('assessmentSessions', 'as_s3_1'));
    const fb = rows.find((r) => r.metricKey === 'fastballVelo');
    expect(dA.deltaFor(fb, CT.model.metric('fastballVelo')).kind).toBe('first');
  });
});

describe('assess: speed default, sorting, tiles, module pcts', () => {
  test('defaultSpeedKey is thirtyYard for young bands, sixtyYard otherwise', () => {
    expect(dA.defaultSpeedKey(CT.store.getPlayer('plr_s3_y12'))).toBe('thirtyYard');
    expect(dA.defaultSpeedKey(CT.store.getPlayer('plr_s3_p15'))).toBe('sixtyYard');
    expect(dA.defaultSpeedKey(CT.store.getPlayer('plr_s3_y12'), 'sixtyYard')).toBe('sixtyYard');
  });

  test('sortReadings follows catalog order (hitting before throwing before speed)', () => {
    const rows = dA.sortReadings(dA.readingsForSession(CT.store.getById('assessmentSessions', 'as_s3_1')));
    expect(rows.map((r) => r.metricKey)).toEqual(['exitVeloMax', 'fastballVelo', 'maxThrowDist', 'sixtyYard']);
  });

  test('overviewTiles counts sessions, readings, assessed players', () => {
    const t = dA.overviewTiles();
    expect(t.sessions).toBe(2);
    expect(t.readings).toBe(6);
    expect(t.assessed).toBe(1);
    expect(t.players).toBe(3);
  });

  test('sessionsSorted returns newest-first', () => {
    expect(dA.sessionsSorted().map((s) => s.id)).toEqual(['as_s3_1', 'as_s3_0']);
    expect(dA.sessionsSorted('plr_s3_p15').length).toBe(2);
  });

  test('modulePcts averages benchmarked percentiles per module', () => {
    const mods = dA.modulePcts(CT.store.getById('assessmentSessions', 'as_s3_1'));
    const ids = mods.map((m) => m.id);
    expect(ids).toEqual(['hitting', 'throwing', 'speed']);
    const player = CT.store.getPlayer('plr_s3_p15');
    const expectHit = Math.round(dA.pctFor(player, 'exitVeloMax', 88));
    expect(mods[0].pct).toBe(expectHit);
    expect(mods.every((m) => m.pct == null || (m.pct >= 0 && m.pct <= 100))).toBe(true);
  });
});

describe('assess: previewFor live percentile', () => {
  const player = () => CT.store.getPlayer('plr_s3_p15');

  test('empty input reports benchmark availability', () => {
    expect(dA.previewFor(player(), 'exitVeloMax', '')).toMatchObject({ state: 'empty', hasBench: true });
  });
  test('out-of-range values are flagged with the plausible range', () => {
    const m = CT.model.metric('exitVeloMax');
    const out = dA.previewFor(player(), 'exitVeloMax', String(m.range[1] + 10));
    expect(out.state).toBe('range');
    expect(out.max).toBe(m.range[1]);
  });
  test('valid value returns the same percentile the benchmarks module computes', () => {
    const band = CT.model.bandFor(player());
    const pv = dA.previewFor(player(), 'exitVeloMax', '88');
    expect(pv.state).toBe('pct');
    expect(pv.pct).toBe(CT.benchmarks.percentileFor(band, 'exitVeloMax', 88));
  });
});

describe('assess: saveAssessment (writes + preset persistence)', () => {
  test('rejects empty module selection and empty measurements', () => {
    const wiz = dA.newWiz('plr_s3_c');
    wiz.modules = {};
    expect(dA.saveAssessment(wiz).ok).toBe(false);
    wiz.modules = { hitting: true };
    const res = dA.saveAssessment(wiz);
    expect(res).toEqual({ ok: false, error: 'Enter at least one measurement.' });
  });

  test('rejects out-of-range values via validateMetricReading', () => {
    const wiz = dA.newWiz('plr_s3_c');
    wiz.modules = { hitting: true };
    wiz.values = { exitVeloMax: '250' };
    const res = dA.saveAssessment(wiz);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/exit velo/i);
  });

  test('saves ONE session + N readings + anthro, remembers the preset', () => {
    const before = CT.store.all('metricReadings').length;
    const wiz = dA.newWiz('plr_s3_c');
    wiz.modules = { fielding: true, body: true };
    wiz.values = { popTime: '2.4' };
    wiz.basePath = '60';
    wiz.heightIn = '62';
    wiz.weightLb = '';
    wiz.moduleNotes.fielding = 'quick exchange';
    const res = dA.saveAssessment(wiz);
    expect(res.ok).toBe(true);
    expect(res.readings).toBe(1);
    expect(CT.store.all('metricReadings').length).toBe(before + 1);

    const sess = CT.store.getById('assessmentSessions', res.session.id);
    expect(sess.modules).toEqual(['fielding', 'body']);
    expect(sess.moduleNotes.fielding).toBe('quick exchange');

    const rd = dA.readingsForSession(sess)[0];
    expect(rd.metricKey).toBe('popTime');
    expect(rd.basePath).toBe(60);
    expect(rd.source).toBe('assessment');

    const anthro = dA.anthroForSession(sess);
    expect(anthro.heightIn).toBe(62);
    expect(anthro.weightLb).toBe(null);

    const settings = CT.store.getSettings();
    expect(settings.assessPreset).toEqual(['fielding', 'body']);
  });
});

// ---------------------------------------------------------------------------
// derive-programs
// ---------------------------------------------------------------------------
describe('programs: adherence + labels', () => {
  test('adherence dedupes same-day logs and matches CT.programs math', () => {
    const a = CT.store.getById('programAssignments', 'asg_s3_1');
    const adh = dP.adherence(a);
    const prog = CT.store.getById('programs', 'prg_s3_1');
    const expected = CT.programs.adherenceFor(prog, a, dP.logsForAssignment(a.id));
    expect(adh).toEqual(expected);
    expect(adh.done).toBe(1); // two logs on one date = ONE done day
    expect(adh.due).toBeGreaterThanOrEqual(4); // Mon/Thu over 2+ weeks
  });

  test('teamAdherence and adherenceBars aggregate per player', () => {
    const team = dP.teamAdherence();
    const bars = dP.adherenceBars();
    expect(team.due).toBeGreaterThan(0);
    expect(bars.length).toBe(1);
    expect(bars[0].name).toBe('Vic Velo');
    expect(bars[0].pct).toBe(Math.round((team.done / team.due) * 100));
  });

  test('adherenceTone thresholds: ok ≥75, warn <75, danger <50', () => {
    expect(dP.adherenceTone(75)).toBe('ok');
    expect(dP.adherenceTone(74)).toBe('warn');
    expect(dP.adherenceTone(50)).toBe('warn');
    expect(dP.adherenceTone(49)).toBe('danger');
    expect(dP.adherenceTone(null)).toBe('neutral');
  });

  test('dowLabel sorts and joins weekdays', () => {
    expect(dP.dowLabel([4, 1])).toBe('Mon · Thu');
    expect(dP.dowLabel(null)).toBe('flexible days');
  });
});

describe('programs: drills + items', () => {
  test('usageCount counts drill refs across stored programs', () => {
    expect(dP.usageCount('drl_s3_x')).toBe(2);
    expect(dP.usageCount('drl_never')).toBe(0);
  });

  test('parseEquipment splits and trims', () => {
    expect(dP.parseEquipment(' tee , L-screen ,,')).toEqual(['tee', 'L-screen']);
  });

  test('itemLabel renders sets×reps and flags removed drills', () => {
    const it = { kind: 'drill', drillId: 'drl_s3_x', sets: 3, reps: 8, notes: '' };
    expect(dP.itemLabel(it)).toMatchObject({ text: 'Custom Tee — 3×8', missing: false });
    const gone = dP.itemLabel({ kind: 'drill', drillId: 'drl_nope', sets: null, reps: null });
    expect(gone.missing).toBe(true);
    expect(dP.itemLabel({ kind: 'step', text: 'Sprint' }).text).toBe('Sprint');
  });

  test('drillName falls back to the seed catalog for deleted seed drills', () => {
    const seed = CT.store.drillLibrary().find((d) => d.id.indexOf('drl_seed_') === 0);
    expect(dP.drillName(seed.id)).toBe(seed.name);
  });
});

describe('programs: week grouping', () => {
  test('identical consecutive weeks collapse; distinct weeks split', () => {
    const prog = CT.store.getById('programs', 'prg_s3_1');
    const groups = dP.weekGroups(prog);
    // wk1-2 identical (wk2 inherits wk1), wk3 differs (own day 0), wk4 inherits wk1 again.
    expect(groups.map((g) => [g.from, g.to])).toEqual([[0, 1], [2, 2], [3, 3]]);
    expect(groups[1].days[0].title).toBe('A+');
    expect(groups[1].days[0].intensity).toBe('high');
    expect(groups[0].days[0].inherit).toBe(false);
    expect(groups[2].days[0].inherit).toBe(true); // wk4 inherits week 1
  });

  test('assignment daysOfWeek drive the weekday labels', () => {
    const prog = CT.store.getById('programs', 'prg_s3_1');
    const groups = dP.weekGroups(prog);
    expect(groups[0].days.map((d) => d.label)).toEqual(['Mon', 'Thu']);
  });

  test('generated plan groups by content and uses the generator pattern', () => {
    expect(velo15.ok).toBe(true);
    const groups = dP.weekGroups(velo15.program, velo15.assignment.daysOfWeek);
    const totalWeeks = groups.reduce((s, g) => s + (g.to - g.from + 1), 0);
    expect(totalWeeks).toBe(velo15.program.weeks);
    expect(groups.length).toBeLessThan(velo15.program.weeks); // grouping happened
    const dows = velo15.assignment.daysOfWeek;
    expect(groups[0].days.map((d) => d.label)).toEqual(dows.map((n) => dP.DOW[n]));
  });
});

describe('programs: description parsing + generator helpers', () => {
  test('descriptionParts splits why-line, SAFETY rows, and prose', () => {
    const parts = dP.descriptionParts(velo15.program.description);
    expect(parts.why.indexOf('Why this program:')).toBe(0);
    expect(parts.why).toBe(velo15.why);
    expect(parts.safety.length).toBeGreaterThan(0);
    expect(parts.rest.length).toBeGreaterThan(0);
    expect(dP.descriptionParts('')).toEqual({ why: '', safety: [], rest: '' });
  });

  test('minStartDate blocks a same-day 70-pitch outing (rest starts tomorrow)', () => {
    const player = CT.store.getPlayer('plr_s3_p15');
    const goal = CT.generatorData.GOALS.find((g) => g.id === 'thr-velo');
    const ms = dP.minStartDate(player, goal);
    expect(ms).not.toBeNull();
    // 70 pitches at 15 → 3 rest days; same-day outing COUNTS (web parity:
    // restEligibleInDays = restNeeded − 0 = 3 → earliest start today+3).
    expect(ms.date).toBe(iso(3));
    expect(ms.why).toMatch(/Threw 70 pitches today/);
    expect(ms.why).toMatch(/3 rest days/);
  });

  test('minStartDate is null for non-throwing goals and non-pitchers', () => {
    const goalHit = CT.generatorData.GOALS.find((g) => g.id === 'hit-contact');
    expect(dP.minStartDate(CT.store.getPlayer('plr_s3_p15'), goalHit)).toBeNull();
    const goalThr = CT.generatorData.GOALS.find((g) => g.id === 'thr-velo');
    expect(dP.minStartDate(CT.store.getPlayer('plr_s3_y12'), goalThr)).toBeNull();
  });

  test('revealPct picks the domain-driving percentile from generatorMeta', () => {
    const r = dP.revealPct(velo15);
    expect(r).not.toBeNull();
    expect(r.label).toBe('Throw velo');
    expect(r.pct).toBe(velo15.program.generatorMeta.percentiles.fastballVelo);
  });

  test('generated plan preserves the Pitch Smart preflight start date', () => {
    // generate() was given startDate = today+7 (after the 4-day rest window).
    expect(velo15.assignment.startDate).toBe(iso(7));
    expect(velo15.program.generatorMeta.rulesVersion).toBe(CT.generatorData.RULES_VERSION);
  });
});
