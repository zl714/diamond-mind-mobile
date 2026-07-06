/* derive-io.test.js — behavioural spec proving Settings import/export
   (src/core/io-core.js + src/lib/io-native.ts) accepts the WEB APP's real
   export schema, not just data this mobile build produced itself.
   src/core/io-core.js and src/core/migrate.js are verbatim ports of the web
   app's js/io.js (prepareImport) and js/migrate.js (byte-identical — diffed
   against github.com/zl714/diamond-mind-coach) — fixtures below are built by
   hand to match that real schema: a v4 envelope (CT.store.exportAll()'s
   exact shape), a v3 envelope (missing every v4-only field), and a legacy
   'coach-tracker' v2 export with its real quirks (#CTGAMEMETA# notes
   trailer, [box:<id>] workload tag, "Arm pain reported: N/10." check-in
   text, lessons/programSessions/benchmarks collections that no longer exist
   in v3+). */
'use strict';

const { freeze } = require('./freeze');

freeze(); // BEFORE the core loads

const CT = require('../src/core');

function resetStore() {
  CT.store.load();
  CT.store.clearAll();
}

describe('io-core — v4 export/import parity with the web app schema', () => {
  beforeEach(resetStore);

  test('round-trips a real v4 export payload (2 players, a finalized game, workload, settings)', () => {
    const fixture = {
      app: 'diamond-mind',
      schemaVersion: 4,
      exportedAt: '2026-06-01T12:00:00.000Z',
      settings: {
        orgName: 'River Hawks Youth', coachName: 'Coach Lee',
        onboarding: { dismissed: true }, assessPreset: ['hitting', 'throwing'],
        speedDefault: 'sixtyYard', lessonFocusDefault: 'throwing', drillSeedVersion: 3,
      },
      teams: [{ id: 'team_1', name: 'River Hawks', level: 'youth' }],
      seasons: [{ id: 'season_1', name: 'Spring 2026', level: 'youth', startDate: '2026-03-01' }],
      players: [
        CT.model.Player({ id: 'plr_io_1', name: 'Theo Alvarez', birthdate: '2013-09-21', positions: ['OF'] }),
        CT.model.Player({ id: 'plr_io_2', name: 'Jaxon Lee', birthdate: '2012-06-02', positions: ['P'] }),
      ],
      anthroReadings: [],
      assessmentSessions: [],
      metricReadings: [],
      games: [CT.model.Game({
        id: 'gm_io_1', date: '2026-05-20', opponent: 'Blue Sox', homeAway: 'home',
        scoreFor: 5, scoreAgainst: 2, final: true, ipg: 6,
      })],
      battingStatLines: [CT.model.BattingStatLine({
        id: 'bl_io_1', gameId: 'gm_io_1', playerId: 'plr_io_1', pa: 4, ab: 3, h: 2, b2: 1, bb: 1, rbi: 2, r: 1,
      })],
      pitchingAppearances: [CT.model.PitchingAppearance({
        id: 'pit_io_1', gameId: 'gm_io_1', playerId: 'plr_io_2', outs: 12,
        h: 4, r: 2, er: 1, bb: 1, so: 6, pitches: 55, strikes: 35,
      })],
      fieldingStatLines: [CT.model.FieldingStatLine({
        id: 'fl_io_1', gameId: 'gm_io_1', playerId: 'plr_io_1', position: 'CF', po: 3, a: 0, e: 1,
      })],
      workloadLogs: [CT.model.WorkloadLog({
        playerId: 'plr_io_2', date: '2026-05-20', pitches: 55, outs: 12, type: 'game',
        sourceRef: { kind: 'box', id: 'pit_io_1' },
      })],
      dailyCheckIns: [CT.model.DailyCheckIn({ playerId: 'plr_io_2', date: '2026-05-21', painLevel: 2, armPain: false })],
      drills: [CT.model.Drill({ id: 'drill_io_1', name: 'Long toss', category: 'throwing' })],
      programs: [CT.model.Program({ id: 'prog_io_1', name: 'Arm care 4wk', type: 'throwing', weeks: 4, daysPerWeek: 3, days: [] })],
      programAssignments: [CT.model.ProgramAssignment({
        id: 'asn_io_1', playerId: 'plr_io_2', programId: 'prog_io_1', startDate: '2026-05-01', status: 'active',
      })],
      sessionLogs: [CT.model.SessionLog({ id: 'sl_io_1', playerId: 'plr_io_1', date: '2026-05-22', notes: 'Good round' })],
    };

    const prepared = CT.ioCore.prepareImport(fixture);
    expect(prepared.from).toBe('v4');
    expect(prepared.data.players).toHaveLength(2);

    const counts = CT.ioCore.countRows(prepared.data);
    expect(counts.find((c) => c.key === 'games').count).toBe(1);
    expect(counts.find((c) => c.key === 'players').count).toBe(2);

    CT.store.importAll(prepared.data);
    expect(CT.store.getPlayers()).toHaveLength(2);
    expect(CT.store.getById('games', 'gm_io_1').opponent).toBe('Blue Sox');
    expect(CT.store.byPlayer('workloadLogs', 'plr_io_2')).toHaveLength(1);
    expect(CT.store.getSettings().orgName).toBe('River Hawks Youth');

    // Round-trip: exporting again reproduces an equivalent v4 envelope.
    const reExported = CT.store.exportAll();
    expect(reExported.app).toBe('diamond-mind');
    expect(reExported.schemaVersion).toBe(4);
    expect(reExported.players).toHaveLength(2);
    expect(reExported.games).toHaveLength(1);
  });

  test('rejects a single-player export (scope:"player")', () => {
    const singlePlayer = { app: 'diamond-mind', scope: 'player', schemaVersion: 4, player: CT.model.Player({ name: 'Solo' }) };
    expect(() => CT.ioCore.prepareImport(singlePlayer)).toThrow(/single-player export/i);
  });

  test('rejects an unrecognized app name', () => {
    expect(() => CT.ioCore.prepareImport({ app: 'some-other-app', players: [] })).toThrow(/Unrecognized app/i);
  });

  test('rejects an unsupported schema version', () => {
    expect(() => CT.ioCore.prepareImport({ app: 'diamond-mind', schemaVersion: 99, players: [] })).toThrow(/Unsupported schema version/i);
  });

  test('rejects a payload with no players array', () => {
    expect(() => CT.ioCore.prepareImport({ app: 'diamond-mind' })).toThrow(/missing a "players" array/i);
  });

  test('accepts a v3 export and defaults every v4-only field via the model factories', () => {
    const v3Fixture = {
      app: 'diamond-mind',
      schemaVersion: 3,
      exportedAt: '2025-01-01T00:00:00.000Z',
      settings: { orgName: 'Legacy Org' },
      teams: [], seasons: [],
      players: [{ id: 'plr_v3_1', name: 'Old Player', birthdate: '2012-01-01', positions: ['SS'] }], // no v4 'readiness'
      anthroReadings: [], assessmentSessions: [], metricReadings: [],
      games: [], battingStatLines: [], pitchingAppearances: [], fieldingStatLines: [],
      workloadLogs: [], dailyCheckIns: [], drills: [], programs: [], programAssignments: [],
      sessionLogs: [{ id: 'sl_v3_1', playerId: 'plr_v3_1', date: '2025-01-02', itemChecks: {}, extraDrillIds: [] }], // no v4 'focus'
    };
    const prepared = CT.ioCore.prepareImport(v3Fixture);
    expect(prepared.from).toBe('v3');

    CT.store.importAll(prepared.data);
    const player = CT.store.getPlayer('plr_v3_1');
    expect(player).not.toBeNull();
    expect(player.readiness).toBeDefined(); // v4-only field defaulted, never dropped
    const log = CT.store.getById('sessionLogs', 'sl_v3_1');
    expect(log.focus).toBeDefined();
  });
});

describe('io-core — legacy v2 "coach-tracker" import (real quirks migrated)', () => {
  beforeEach(resetStore);

  test('detects v2, unwraps #CTGAMEMETA#/[box:] tags, converts pain notes, backfills quickStats', () => {
    const v2Fixture = {
      app: 'coach-tracker',
      schemaVersion: 2,
      players: [{ id: 'plr_v2_1', name: 'Old Kid', birthdate: '2012-01-01', positions: ['pitcher'] }],
      games: [{
        id: 'gm_v2_1', date: '2025-04-01', opponent: 'Hawks', homeAway: 'home', scoreFor: 4, scoreAgainst: 1,
        notes: 'Good team win. #CTGAMEMETA#{"ipg":6,"final":true,"v":2,"dec":{"pitapp_v2_1":"W"}}',
      }],
      workloadLogs: [{ playerId: 'plr_v2_1', date: '2025-04-01', pitches: 60, outs: 12, type: 'game', notes: 'solid outing [box:pitapp_v2_1]' }],
      dailyCheckIns: [{ playerId: 'plr_v2_1', date: '2025-04-02', notes: 'Arm pain reported: 6/10.', armPain: true }],
      drills: [{ id: 'drill_v2_1', name: 'Bucket drill', category: 'mobility', defaultNotes: 'Old description' }],
      programs: [{ id: 'prog_v2_1', name: 'Old arm program', category: 'arm-care', checklist: ['Stretch', 'Long toss'], sessionsPerWeek: 3, weeks: 4 }],
      programAssignments: [{ id: 'asn_v2_1', playerId: 'plr_v2_1', programId: 'prog_v2_1', startDate: '2025-04-01', status: 'active' }],
      lessons: [{ id: 'lesson_v2_1', playerId: 'plr_v2_1', date: '2025-04-03', notes: 'Bullpen', quickStats: { fastballVelo: 68 }, drillIds: [] }],
      programSessions: [{ id: 'psess_v2_1', playerId: 'plr_v2_1', date: '2025-04-01', weekIndex: 0, completed: true, soreness: 4 }],
      metricReadings: [],
      assessmentSessions: [],
      benchmarks: [{ someKey: 'value' }], // must be dropped on migration
    };

    expect(CT.migrate.isV2(v2Fixture)).toBe(true);
    const prepared = CT.ioCore.prepareImport(v2Fixture);
    expect(prepared.from).toBe('v2');
    expect(prepared.data.schemaVersion).toBe(3);
    expect(prepared.data.benchmarks).toBeUndefined();

    CT.store.importAll(prepared.data);

    const game = CT.store.all('games')[0];
    expect(game.notes).toBe('Good team win.');
    expect(game.ipg).toBe(6);
    expect(game.final).toBe(true);
    expect(game.decisions.pitapp_v2_1).toBe('W');

    const wl = CT.store.byPlayer('workloadLogs', 'plr_v2_1')[0];
    expect(wl.notes).toBe('solid outing');
    expect(wl.sourceRef).toEqual({ kind: 'box', id: 'pitapp_v2_1' });

    const checkIn = CT.store.byPlayer('dailyCheckIns', 'plr_v2_1')[0];
    expect(checkIn.painLevel).toBe(6);

    const drill = CT.store.getById('drills', 'drill_v2_1');
    expect(drill.category).toBe('strength'); // v2 'mobility' -> v3 'strength' (case-insensitive map)
    expect(drill.description).toBe('Old description');

    const program = CT.store.all('programs')[0];
    expect(program.type).toBe('throwing'); // v2 'arm-care' -> v3 'throwing'
    expect(program.daysPerWeek).toBe(3);
    expect(program.days[0].items).toEqual([
      expect.objectContaining({ kind: 'step', text: 'Stretch' }),
      expect.objectContaining({ kind: 'step', text: 'Long toss' }),
    ]);

    // Lesson -> SessionLog 1:1, plus its quickStats backfilled into a real metricReading.
    const sessionLog = CT.store.byPlayer('sessionLogs', 'plr_v2_1').find((s) => s.id === 'lesson_v2_1');
    expect(sessionLog).toBeDefined();
    const reading = CT.store.byPlayer('metricReadings', 'plr_v2_1').find((r) => r.metricKey === 'fastballVelo');
    expect(reading).toBeDefined();
    expect(reading.value).toBe(68);
    expect(reading.source).toBe('migrated-quickstat');

    // Completed ProgramSession -> SessionLog (soreness folded into notes).
    const fromSession = CT.store.byPlayer('sessionLogs', 'plr_v2_1').find((s) => s.id === 'psess_v2_1');
    expect(fromSession).toBeDefined();
    expect(fromSession.notes).toMatch(/Soreness 4\/10/);
  });
});
