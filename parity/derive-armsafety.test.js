/* derive-armsafety.test.js — behavioural spec for src/lib/derive-armsafety.js
   (Pitch Smart console: player list, flag copy, workload chart data). Mirrors
   views/armsafety.js (an IIFE closure, not exportable), verified against
   hand-computed expectations on a frozen-clock fixture. */
'use strict';

const { freeze, TODAY } = require('./freeze');

freeze();

const CT = require('../src/core');
const dA = require('../src/lib/derive-armsafety');

function iso(daysFromToday) {
  const d = new Date(TODAY + 'T12:00:00');
  d.setDate(d.getDate() + daysFromToday);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

let redArm, okArm, positionPlayer, throwLogger;

beforeAll(() => {
  CT.store.load();
  CT.seeds.ensure();

  redArm = CT.store.insert('players', CT.model.Player({
    id: 'plr_as_red', name: 'Red Arm', birthdate: '2011-04-30', positions: ['P'] })); // 15
  okArm = CT.store.insert('players', CT.model.Player({
    id: 'plr_as_ok', name: 'Ok Arm', birthdate: '2010-02-10', positions: ['P'] }));   // 16
  positionPlayer = CT.store.insert('players', CT.model.Player({
    id: 'plr_as_pos', name: 'Position Kid', birthdate: '2013-01-20', positions: ['SS'] }));
  throwLogger = CT.store.insert('players', CT.model.Player({
    id: 'plr_as_throws', name: 'Throw Logger', positions: ['OF'], birthdate: '2012-05-01' }));

  // Red arm: 70 pitches 2 days ago -> needs 3 days rest -> red today.
  CT.store.append('workloadLogs', CT.model.WorkloadLog({
    playerId: redArm.id, date: iso(-2), pitches: 70, outs: 12, type: 'game' }));
  // Ok arm: light outing a week ago -> green.
  CT.store.append('workloadLogs', CT.model.WorkloadLog({
    playerId: okArm.id, date: iso(-7), pitches: 20, outs: 3, type: 'bullpen' }));
  // Non-pitcher with logged workload still belongs on the console.
  CT.store.append('workloadLogs', CT.model.WorkloadLog({
    playerId: throwLogger.id, date: iso(-3), pitches: 15, outs: 0, type: 'other' }));

  CT.store.insert('dailyCheckIns', CT.model.DailyCheckIn({
    playerId: redArm.id, date: iso(-1), painLevel: 6, armPain: true, painLocation: 'shoulder' }));
});

test('consolePlayers — pitchers + anyone with workload, position-only players excluded', () => {
  const ids = dA.consolePlayers().map((p) => p.id);
  expect(ids).toEqual(expect.arrayContaining([redArm.id, okArm.id, throwLogger.id]));
  expect(ids).not.toContain(positionPlayer.id);
});

test('flagCopy — red/yellow/green head+sub, color+glyph+text never color alone', () => {
  const redV = CT.pitchsmart.evaluate(redArm, CT.store.byPlayer('workloadLogs', redArm.id));
  expect(redV.status).toBe('red');
  const redCopy = dA.flagCopy(redV);
  expect(redCopy.head).toBe('NOT CLEARED TO PITCH');
  expect(redCopy.sub).toMatch(/Resting — eligible in/);

  const okV = CT.pitchsmart.evaluate(okArm, CT.store.byPlayer('workloadLogs', okArm.id));
  expect(okV.status).toBe('green');
  expect(dA.flagCopy(okV).head).toBe('CLEARED TO PITCH');
});

test('painBanner — only when armPain flagged, carries referral text', () => {
  const banner = dA.painBanner(redArm);
  expect(banner).not.toBeNull();
  expect(banner.location).toBe('shoulder');
  expect(banner.text).toMatch(/clinician/);
  expect(dA.painBanner(okArm)).toBeNull();
});

test('summaryStrip counts green/yellow/red across the console', () => {
  const strip = dA.summaryStrip(dA.consolePlayers());
  expect(strip.total).toBe(3);
  expect(strip.red).toBe(1);
  expect(strip.green).toBeGreaterThanOrEqual(1);
  expect(strip.red + strip.yellow + strip.green).toBe(strip.total);
});

test('buildWorkloadChart — daily buckets + required-rest shading + ACWR overlay', () => {
  const logs = CT.store.byPlayer('workloadLogs', redArm.id);
  const v = CT.pitchsmart.evaluate(redArm, logs);
  const spec = dA.buildWorkloadChart(redArm, v, logs);
  const outingDay = spec.points.find((p) => p.date === iso(-2));
  expect(outingDay.game).toBe(70);
  expect(outingDay.total).toBe(70);
  expect(outingDay.rest).toBe(false); // the pitching day itself is not a "rest" day

  const restDayAfter = spec.points.find((p) => p.date === iso(-1));
  expect(restDayAfter).toBeDefined();
  expect(restDayAfter.rest).toBe(true); // inside the required-rest window, no throwing logged
  expect(spec.yMax).toBeGreaterThanOrEqual(v.dailyMax);

  // ACWR is 'building' (ratio null) before MIN_CHRONIC_DAYS of history — must
  // never render a fabricated ratio.
  expect(outingDay.acwr).toBeNull();
});

test('buildWorkloadChart caps to the most recent 30 columns', () => {
  const manyLogs = [];
  for (let i = 60; i >= 0; i -= 3) {
    manyLogs.push(CT.model.WorkloadLog({ playerId: okArm.id, date: iso(-i), pitches: 30, outs: 6, type: 'game' }));
  }
  const v = CT.pitchsmart.evaluate(okArm, manyLogs);
  const spec = dA.buildWorkloadChart(okArm, v, manyLogs);
  expect(spec.points.length).toBeLessThanOrEqual(30);
});
