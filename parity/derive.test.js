/* derive.test.js — verifies the TRANSLITERATED derivation layer
   (src/lib/derive.js: dashboard rollup, Today rows, alerts.build, player
   tools/grade, roster pills, session-log throws readout, savantColor) against
   hand-computed expectations on a frozen-clock fixture. The web view logic it
   mirrors lives inside IIFE closures (not exportable), so this is a
   behavioural spec rather than a golden diff. */
'use strict';

const { freeze, TODAY } = require('./freeze');

freeze(); // BEFORE the core loads

const CT = require('../src/core');
const derive = require('../src/lib/derive');

function iso(daysFromToday) {
  const d = new Date(TODAY + 'T12:00:00');
  d.setDate(d.getDate() + daysFromToday);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

beforeAll(() => {
  CT.store.load();
  CT.seeds.ensure();

  // Roster: red-arm pitcher, cleared pitcher, pain kid, fresh position player.
  CT.store.insert('players', CT.model.Player({
    id: 'plr_d_red', name: 'Red Arm', birthdate: '2011-04-30', positions: ['P'] })); // 15
  CT.store.insert('players', CT.model.Player({
    id: 'plr_d_ok', name: 'Ok Arm', birthdate: '2010-02-10', positions: ['P'] }));   // 16
  CT.store.insert('players', CT.model.Player({
    id: 'plr_d_pain', name: 'Pain Kid', birthdate: '2013-01-20', positions: ['OF'] })); // 13
  CT.store.insert('players', CT.model.Player({
    id: 'plr_d_new', name: 'New Kid', birthdate: '2014-03-15', positions: ['SS'] }));  // 12

  // Red arm: 70 pitches 2 days ago → 3 rest days needed → red today.
  CT.store.append('workloadLogs', CT.model.WorkloadLog({
    playerId: 'plr_d_red', date: iso(-2), pitches: 70, outs: 12, type: 'game' }));
  // Ok arm: light outing a week ago → green.
  CT.store.append('workloadLogs', CT.model.WorkloadLog({
    playerId: 'plr_d_ok', date: iso(-7), pitches: 20, outs: 3, type: 'game' }));

  // Pain kid: armPain check-in 3 days ago (recent → attention + red alert).
  CT.store.append('dailyCheckIns', CT.model.DailyCheckIn({
    playerId: 'plr_d_pain', date: iso(-3), painLevel: 5, armPain: true, soreness: 2 }));

  // Ok arm: FRESH assessment (so he is NOT overdue).
  const sess = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
    id: 'as_d_1', playerId: 'plr_d_ok', date: iso(-5), modules: ['hitting', 'throwing'] }));
  [['exitVeloMax', 88], ['fastballVelo', 78]].forEach(([k, v]) =>
    CT.store.append('metricReadings', CT.model.MetricReading({
      playerId: 'plr_d_ok', assessmentSessionId: sess.id, metricKey: k, value: v, date: iso(-5), source: 'assessment' })));
  // …and an OLDER reading so the assessment event has a real delta.
  const sess0 = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
    id: 'as_d_0', playerId: 'plr_d_ok', date: iso(-40), modules: ['hitting'] }));
  CT.store.append('metricReadings', CT.model.MetricReading({
    playerId: 'plr_d_ok', assessmentSessionId: sess0.id, metricKey: 'exitVeloMax', value: 84, date: iso(-40), source: 'assessment' }));

  // Active program due today for Ok Arm (daysOfWeek = every day) + low adherence.
  CT.store.insert('programs', CT.model.Program({
    id: 'prg_d_1', name: 'Arm Care Block', type: 'throwing', weeks: 4,
    days: [
      { weekIndex: 0, dayIndex: 0, title: 'D1', intensity: 'medium', items: [{ kind: 'step', text: 'Bands' }] },
      { weekIndex: 0, dayIndex: 1, title: 'D2', intensity: 'low', items: [{ kind: 'step', text: 'Long toss' }] }
    ]
  }));
  CT.store.insert('programAssignments', CT.model.ProgramAssignment({
    id: 'asg_d_1', playerId: 'plr_d_ok', programId: 'prg_d_1',
    startDate: iso(-14), daysOfWeek: [0, 1, 2, 3, 4, 5, 6], status: 'active' }));
  // Only one logged session in 2 weeks of daily due → adherence << 50% → red.
  CT.store.insert('sessionLogs', CT.model.SessionLog({
    id: 'sl_d_1', playerId: 'plr_d_ok', assignmentId: 'asg_d_1', date: iso(-14), rpe: 5 }));
});

describe('savantColor (charts.js transliteration)', () => {
  test('endpoints and midpoint match the web ramp', () => {
    expect(derive.savantColor(0)).toBe('rgb(61,111,180)');   // #3D6FB4
    expect(derive.savantColor(50)).toBe('rgb(152,162,174)'); // #98A2AE
    expect(derive.savantColor(100)).toBe('rgb(210,45,73)');  // #D22D49
  });
  test('clamps out-of-range and non-numeric input', () => {
    expect(derive.savantColor(-20)).toBe(derive.savantColor(0));
    expect(derive.savantColor(140)).toBe(derive.savantColor(100));
    expect(derive.savantColor('nope')).toBe(derive.savantColor(0));
  });
  test('interpolates between stops', () => {
    expect(derive.savantColor(25)).toBe('rgb(107,137,177)'); // cold→mid halfway
    expect(derive.savantColor(75)).toBe('rgb(181,104,124)'); // mid→hot halfway
  });
});

describe('dashboard rollup + hero', () => {
  test('rollup counts arms, pain, overdue, distinct attention', () => {
    const r = derive.rollup(CT.store.getPlayers());
    expect(r.pitchers).toBe(2);
    expect(r.resting).toBe(1);   // Red Arm
    expect(r.cleared).toBe(1);   // Ok Arm
    expect(r.pain).toBe(1);      // Pain Kid
    // Overdue: Red Arm (never assessed), Pain Kid, New Kid — Ok Arm is current.
    expect(r.overdue).toBe(3);
    // Distinct attention players: red + pain + new (Ok Arm is fine).
    expect(r.attentionCount).toBe(3);
    expect(r.attentionIds.sort()).toEqual(['plr_d_new', 'plr_d_pain', 'plr_d_red']);
  });

  test('heroStatus is critical (danger) with resting arm + pain', () => {
    const r = derive.rollup(CT.store.getPlayers());
    const h = derive.heroStatus(r, derive.buildAlerts());
    expect(h.tone).toBe('danger');
    expect(h.status).toBe('3 players need attention');
    expect(h.sub).toBe('1 resting arm · 1 pain flag · 3 assessments overdue');
  });

  test('isFresh is false once real activity exists', () => {
    expect(derive.isFresh()).toBe(false);
    const ob = derive.onboardingState();
    expect(ob).toEqual({ hasPlayers: true, hasBaseline: true, hasProgram: true });
  });
});

describe('dueTodayRows', () => {
  test('active every-day assignment is due today and unlogged', () => {
    const rows = derive.dueTodayRows();
    expect(rows.length).toBe(1);
    expect(rows[0].player.id).toBe('plr_d_ok');
    expect(rows[0].program.id).toBe('prg_d_1');
    expect(rows[0].logged).toBe(false);
    expect(rows[0].week).toBe(2); // startDate 14 days ago → week index 2
  });

  test('future-start and paused assignments are excluded', () => {
    const fut = CT.store.insert('programAssignments', CT.model.ProgramAssignment({
      id: 'asg_d_fut', playerId: 'plr_d_pain', programId: 'prg_d_1',
      startDate: iso(7), daysOfWeek: [0, 1, 2, 3, 4, 5, 6], status: 'active' }));
    const paused = CT.store.insert('programAssignments', CT.model.ProgramAssignment({
      id: 'asg_d_paused', playerId: 'plr_d_new', programId: 'prg_d_1',
      startDate: iso(-7), daysOfWeek: [0, 1, 2, 3, 4, 5, 6], status: 'paused' }));
    const rows = derive.dueTodayRows();
    expect(rows.map(r => r.assignment.id)).toEqual(['asg_d_1']);
    CT.store.remove('programAssignments', fut.id);
    CT.store.remove('programAssignments', paused.id);
  });
});

describe('alerts.build (views/alerts.js transliteration)', () => {
  test('pain red + pitchsmart red + adherence red, sorted red-first', () => {
    const alerts = derive.buildAlerts();
    const byCat = {};
    alerts.forEach(a => { (byCat[a.category] = byCat[a.category] || []).push(a); });

    expect(byCat.pain.length).toBe(1);
    expect(byCat.pain[0].severity).toBe('red');
    expect(byCat.pain[0].playerId).toBe('plr_d_pain');
    expect(byCat.pain[0].title).toBe('Arm pain reported 5/10');

    expect(byCat.pitchsmart.length).toBe(1);
    expect(byCat.pitchsmart[0].severity).toBe('red');
    expect(byCat.pitchsmart[0].playerId).toBe('plr_d_red');

    // 1 done / 14 due ≈ 7% < 50% → red adherence.
    expect(byCat.adherence.length).toBe(1);
    expect(byCat.adherence[0].severity).toBe('red');
    expect(byCat.adherence[0].detail).toContain('1/12'); // 2 program days × 6 elapsed weeks-worth of due, 1 logged

    // Reds sort before yellows (all red here) and every alert has a category label.
    const sevs = alerts.map(a => a.severity);
    expect(sevs.slice().sort().reverse()).toEqual(sevs); // 'red' > 'yellow' alphabetically reversed
    alerts.forEach(a => expect(a.categoryLabel).toBeTruthy());
  });

  test('ACWR building zone (ratio null) produces NO workload alert', () => {
    const v = CT.pitchsmart.evaluate(CT.store.getPlayer('plr_d_ok'),
      CT.store.byPlayer('workloadLogs', 'plr_d_ok'));
    expect(v.acwr.zone).toBe('building');
    const acwr = derive.buildAlerts().filter(a => a.category === 'acwr');
    expect(acwr.length).toBe(0);
  });
});

describe('player tools + grade (views/player.js transliteration)', () => {
  test('tools use latest reading + band percentile; grade on 20-80 scale', () => {
    const p = CT.store.getPlayer('plr_d_ok');
    const band = CT.model.bandFor(p);
    const tools = derive.buildTools(p, band);
    expect(tools.map(t => t.key).sort()).toEqual(['exitVeloMax', 'fastballVelo']);
    const ev = tools.find(t => t.key === 'exitVeloMax');
    expect(ev.value).toBe(88); // latest, not the older 84
    expect(ev.pct).toBe(CT.benchmarks.percentileFor(band, 'exitVeloMax', 88));

    const g = derive.gradeFromTools(tools);
    const avg = (tools[0].pct + tools[1].pct) / 2;
    expect(g.grade).toBe(Math.round(20 + (avg / 100) * 60));
    expect(g.n).toBe(2);
    expect(['plus', 'average', 'developing']).toContain(g.band);
    expect(derive.gradeFromTools([])).toBe(null);
  });

  test('deltaParts respects lowerBetter metrics', () => {
    expect(derive.deltaParts(2.5, false).tone).toBe('ok');
    expect(derive.deltaParts(-0.3, true).tone).toBe('ok');    // drop on lower-better = improvement
    expect(derive.deltaParts(0.3, true).tone).toBe('danger');
    expect(derive.deltaParts(0, false).tone).toBe('neutral');
    expect(derive.deltaParts(-1.24, false).sign).toBe('−');   // real minus U+2212
    expect(derive.deltaParts(-1.24, false).mag).toBe(1.2);
  });

  test('buildPlayerEvents: assessment delta vs previous reading', () => {
    const p = CT.store.getPlayer('plr_d_ok');
    const events = derive.buildPlayerEvents(p);
    const assess = events.filter(e => e.kind === 'assessment');
    expect(assess.length).toBe(2);
    const latest = assess.find(e => e.date === iso(-5));
    const evDelta = latest.deltas.find(d => d.label === 'Max Exit Velo');
    expect(evDelta.net).toBe(4); // 88 vs 84
    // newest first
    expect(events[0].date >= events[events.length - 1].date).toBe(true);
  });
});

describe('roster pills (views/players.js transliteration)', () => {
  test('red / cleared / pain / assess-due pills', () => {
    const red = derive.rosterStatus(CT.store.getPlayer('plr_d_red'));
    expect(red.clearance.tone).toBe('danger');
    expect(red.clearance.label).toMatch(/^Resting \dd$/);
    expect(red.assess.label).toBe('No assessment');

    const ok = derive.rosterStatus(CT.store.getPlayer('plr_d_ok'));
    expect(ok.clearance).toEqual({ label: 'Cleared', tone: 'ok', status: 'green' });
    expect(ok.assess).toBe(null);
    expect(ok.pain).toBe(null);

    const pain = derive.rosterStatus(CT.store.getPlayer('plr_d_pain'));
    expect(pain.pain.label).toBe('Pain 5/10');
    expect(pain.clearance).toBe(null); // non-pitcher, no workload → no pill

    const kid = derive.rosterStatus(CT.store.getPlayer('plr_d_new'));
    expect(kid.pain).toBe(null);
    expect(kid.assess.label).toBe('No assessment');
  });
});

describe('session-log helpers (views/session-log.js transliteration)', () => {
  test('throwsReadout hard-blocks a red arm', () => {
    const p = CT.store.getPlayer('plr_d_red');
    const r = derive.throwsReadout(p, TODAY, 10);
    expect(r.blocked).toBe(true);
    expect(r.tone).toBe('danger');
    expect(r.text).toContain('NOT cleared to throw today');
  });

  test('throwsReadout blocks counts over the daily remaining', () => {
    const p = CT.store.getPlayer('plr_d_ok');
    const v = CT.pitchsmart.evaluate(p, CT.store.byPlayer('workloadLogs', p.id), { asOf: TODAY });
    const over = derive.throwsReadout(p, TODAY, v.remainingToday + 1);
    expect(over.blocked).toBe(true);
    const okr = derive.throwsReadout(p, TODAY, v.remainingToday);
    expect(okr.blocked).toBe(false);
    expect(okr.tone).toBe('ok');
    expect(okr.text).toContain(String(v.dailyMax));
  });

  test('showThrowsFor: throwing programs, pitchers, throwing-focus lessons', () => {
    const prog = { type: 'throwing' };
    const hitProg = { type: 'hitting' };
    const pitcher = CT.store.getPlayer('plr_d_ok');
    const fielder = CT.store.getPlayer('plr_d_pain');
    expect(derive.showThrowsFor(prog, fielder, null)).toBe(true);
    expect(derive.showThrowsFor(hitProg, pitcher, null)).toBe(false);
    expect(derive.showThrowsFor(null, pitcher, 'hitting')).toBe(true);
    expect(derive.showThrowsFor(null, fielder, 'throwing')).toBe(true);
    expect(derive.showThrowsFor(null, fielder, 'hitting')).toBe(false);
  });

  test('quickMetricsFor: band-aware speed key + catcher-only pop time', () => {
    const young = CT.store.getPlayer('plr_d_new'); // 12 → 11-12U → thirtyYard
    const older = CT.store.getPlayer('plr_d_ok');  // 16 → sixtyYard
    expect(derive.quickMetricsFor('speed', young)[0].key).toBe('thirtyYard');
    expect(derive.quickMetricsFor('speed', older)[0].key).toBe('sixtyYard');
    expect(derive.quickMetricsFor('fielding', older)).toEqual([]); // not a catcher
    expect(derive.quickMetricsFor('hitting', older).map(s => s.key)).toEqual(['exitVeloMax', 'batSpeed']);
  });

  test('playersByRecentLog pins the last-logged player first', () => {
    const order = derive.playersByRecentLog().map(p => p.id);
    expect(order[0]).toBe('plr_d_ok'); // only player with session logs
  });
});

describe('feed formatting helpers', () => {
  test('relShort / dayLabel', () => {
    expect(derive.relShort(TODAY)).toBe('today');
    expect(derive.relShort(iso(-3))).toBe('3d');
    expect(derive.relShort(iso(-14))).toBe('2w');
    expect(derive.relShort(iso(-60))).toBe('2mo');
    expect(derive.dayLabel(TODAY)).toBe('Today');
    expect(derive.dayLabel(iso(-1))).toBe('Yesterday');
  });

  test('buildDashboardEvents includes lesson focus + pain + assessment', () => {
    CT.store.insert('sessionLogs', CT.model.SessionLog({
      id: 'sl_d_lesson', playerId: 'plr_d_new', focus: 'hitting', date: TODAY, notes: 'Tee work' }));
    const events = derive.buildDashboardEvents(CT.store.getPlayers());
    const lesson = events.find(e => e.title === 'New Kid — lesson (Hitting)');
    expect(lesson).toBeTruthy();
    expect(lesson.kind).toBe('session');
    expect(events.some(e => e.kind === 'pain' && e.title.startsWith('Pain Kid'))).toBe(true);
    expect(events.some(e => e.kind === 'assessment')).toBe(true);
    CT.store.remove('sessionLogs', 'sl_d_lesson');
  });
});
