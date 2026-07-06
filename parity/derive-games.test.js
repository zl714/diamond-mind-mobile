/* derive-games.test.js — behavioural spec for src/lib/derive-games.js
   (games list, box score, finalize idempotency, season/team stats). The web
   view logic it mirrors lives inside views/games.js and views/season.js IIFE
   closures (not exportable), so this verifies against hand-computed
   expectations on a frozen-clock fixture, same convention as derive.test.js. */
'use strict';

const { freeze, TODAY } = require('./freeze');

freeze(); // BEFORE the core loads

const CT = require('../src/core');
const dG = require('../src/lib/derive-games');

function iso(daysFromToday) {
  const d = new Date(TODAY + 'T12:00:00');
  d.setDate(d.getDate() + daysFromToday);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

let bat1, pit1, gm1, gm2;

beforeAll(() => {
  CT.store.load();
  CT.seeds.ensure();

  bat1 = CT.store.insert('players', CT.model.Player({
    id: 'plr_g_bat', name: 'Theo Alvarez', birthdate: '2013-09-21', positions: ['OF'] }));
  pit1 = CT.store.insert('players', CT.model.Player({
    id: 'plr_g_pit', name: 'Jaxon Lee', birthdate: '2012-06-02', positions: ['P'] }));

  gm1 = CT.store.insert('games', CT.model.Game({
    id: 'gm_1', date: iso(-5), opponent: 'River Hawks', homeAway: 'home', scoreFor: 6, scoreAgainst: 3 }));
  gm2 = CT.store.insert('games', CT.model.Game({
    id: 'gm_2', date: iso(-1), opponent: 'Blue Sox', homeAway: 'away', scoreFor: 2, scoreAgainst: 2 }));

  CT.store.insert('battingStatLines', CT.model.BattingStatLine({
    id: 'bl_1', gameId: gm1.id, playerId: bat1.id, pa: 4, ab: 3, h: 2, b2: 1, bb: 1, rbi: 2, r: 1 }));
  CT.store.insert('pitchingAppearances', CT.model.PitchingAppearance({
    id: 'pit_1', gameId: gm1.id, playerId: pit1.id, outs: 12, h: 4, r: 2, er: 1, bb: 1, so: 6, pitches: 55, strikes: 35, bf: 17 }));
  CT.store.insert('fieldingStatLines', CT.model.FieldingStatLine({
    id: 'fl_1', gameId: gm1.id, playerId: bat1.id, position: 'CF', po: 3, a: 0, e: 1 }));

  CT.store.insert('battingStatLines', CT.model.BattingStatLine({
    id: 'bl_2', gameId: gm2.id, playerId: bat1.id, pa: 3, ab: 3, h: 0, so: 2 }));
});

test('vsLabel / resultTone / resultLabel', () => {
  expect(dG.vsLabel(gm1)).toBe('vs River Hawks');
  expect(dG.vsLabel(gm2)).toBe('@ Blue Sox');
  expect(dG.resultTone(gm1)).toBe('ok');
  expect(dG.resultLabel(gm1)).toBe('W 6–3');
  expect(dG.resultTone(gm2)).toBe('warn'); // tie
  expect(dG.resultLabel(gm2)).toBe('T 2–2');
  const scheduled = CT.model.Game({ id: 'gm_sched', date: iso(1), opponent: 'TBD' });
  expect(dG.resultTone(scheduled)).toBe('neutral');
  expect(dG.resultLabel(scheduled)).toBe('Scheduled');
});

test('gamesSorted — newest first', () => {
  const sorted = dG.gamesSorted();
  expect(sorted[0].id).toBe('gm_2'); // iso(-1) newer than iso(-5)
  expect(sorted[1].id).toBe('gm_1');
});

test('gameLines groups by kind', () => {
  const ls = dG.gameLines(gm1);
  expect(ls.bat.map((l) => l.id)).toEqual(['bl_1']);
  expect(ls.pit.map((l) => l.id)).toEqual(['pit_1']);
  expect(ls.fld.map((l) => l.id)).toEqual(['fl_1']);
});

test('finalizeGame is idempotent per outing (sourceRef kind:box)', () => {
  const before = CT.store.byPlayer('workloadLogs', pit1.id).length;
  const logged1 = dG.finalizeGame(gm1);
  expect(logged1).toBe(1);
  const after1 = CT.store.byPlayer('workloadLogs', pit1.id).length;
  expect(after1).toBe(before + 1);
  expect(CT.store.getById('games', gm1.id).final).toBe(true);

  // Re-finalizing must NEVER double-count the same outing.
  const logged2 = dG.finalizeGame(gm1);
  expect(logged2).toBe(0);
  expect(CT.store.byPlayer('workloadLogs', pit1.id).length).toBe(after1);
});

test('reopenGame bumps boxVersion and unlocks', () => {
  const v = dG.reopenGame(gm1);
  expect(v).toBe(2);
  const reopened = CT.store.getById('games', gm1.id);
  expect(reopened.final).toBe(false);
  expect(reopened.boxVersion).toBe(2);
});

test('teamRecord / diffLabel / recordLabel', () => {
  const games = dG.gamesSorted();
  const rec = dG.teamRecord(games);
  expect(rec).toEqual({ w: 1, l: 0, t: 1, rf: 8, ra: 5 });
  expect(dG.recordLabel(rec)).toBe('1-0-1');
  expect(dG.diffLabel(rec)).toBe('+3');
  // negative differential renders the real minus sign (U+2212), never hyphen.
  expect(dG.diffLabel({ rf: 2, ra: 9 })).toBe('−7');
  expect(dG.diffLabel({ rf: 4, ra: 4 })).toBe('0');
});

test('buildSeasonRows + teamTotals recompute rates from raw counters, scoped by gameIds', () => {
  const players = CT.store.getPlayers();
  const allGameIds = dG.gameIdSet(dG.gamesSorted());
  const rows = dG.buildSeasonRows(players, allGameIds);
  const theoRow = rows.find((r) => r.player.id === bat1.id);
  expect(theoRow.hasBat).toBe(true);
  expect(theoRow.bat.pa).toBe(7); // 4 + 3
  expect(theoRow.bat.h).toBe(2);
  expect(theoRow.fld.chances).toBe(4);

  const jaxRow = rows.find((r) => r.player.id === pit1.id);
  expect(jaxRow.pit.ipDisplay).toBe('4.0'); // 12 outs

  // Scoping to only gm2 excludes gm1's lines.
  const gm2Only = dG.gameIdSet([gm2]);
  const rowsScoped = dG.buildSeasonRows(players, gm2Only);
  const theoScoped = rowsScoped.find((r) => r.player.id === bat1.id);
  expect(theoScoped.bat.pa).toBe(3);
  expect(theoScoped.fld).toBeNull();

  const totals = dG.teamTotals(players, allGameIds);
  expect(totals.bat.pa).toBe(7);
  expect(totals.pit.outs).toBe(12);
});

test('applyQualifier splits qualified vs below, never drops rows', () => {
  const rows = [{ v: 5 }, { v: 1 }, { v: 3 }];
  const { qualified, below } = dG.applyQualifier(rows, (r) => r.v, 3);
  expect(qualified.map((r) => r.v)).toEqual([5, 3]);
  expect(below.map((r) => r.v)).toEqual([1]);
  expect(qualified.length + below.length).toBe(rows.length);
});

test('pitchSmartStripFor labels each pitcher once, cleared today', () => {
  const strip = dG.pitchSmartStripFor(gm1);
  expect(strip).toHaveLength(1);
  expect(strip[0].playerId).toBe(pit1.id);
  expect(strip[0].status).toBe('green');
  expect(strip[0].label).toMatch(/Cleared/);
});

test('deleteGameCascade removes the game and every line', () => {
  dG.deleteGameCascade(gm2);
  expect(CT.store.getById('games', gm2.id)).toBeNull();
  expect(CT.store.where('battingStatLines', 'gameId', gm2.id)).toHaveLength(0);
});
