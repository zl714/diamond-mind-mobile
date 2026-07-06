/* scenarios.js — the SHARED golden-parity scenario suite.
   Run once against the web source (scripts/generate-golden.js → parity/golden/*.json)
   and again against src/core in jest; outputs must be deeply equal.
   Requires a frozen environment (parity/freeze.js) — every date below is
   relative to TODAY = 2026-07-06 (a Monday). */
'use strict';

const TODAY = '2026-07-06';

// JSON round-trip so Infinity/undefined behave identically on both sides.
function j(x) { return JSON.parse(JSON.stringify(x === undefined ? null : x)); }

function iso(daysFromToday) {
  const d = new Date(TODAY + 'T12:00:00');
  d.setDate(d.getDate() + daysFromToday);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

/**
 * @param CT the loaded core namespace (web golden run OR mobile src/core)
 * @param autoComplete function — the boot assignment sweep (inline copy for the
 *        web run, CT.boot.autoCompleteEndedAssignments for the mobile run)
 */
function run(CT, autoComplete) {
  const out = {};

  // ---- boot ----------------------------------------------------------------
  CT.store.load();
  CT.seeds.ensure();
  out.boot = {
    schemaVersion: CT.store.SCHEMA_VERSION,
    storageKey: CT.store.KEY,
    seededDrills: CT.store.all('drills').length,
    seedIdSample: CT.store.all('drills').map(d => d.id).sort().slice(0, 5),
    drillSeedVersion: CT.store.getSettings().drillSeedVersion,
    collections: CT.store.COLLECTION_NAMES.slice().sort(),
    appendOnly: j(CT.store.APPEND_ONLY)
  };

  // ---- roster ---------------------------------------------------------------
  const players = {
    p1: CT.model.Player({ id: 'plr_fix_p1', name: 'Ace Young', birthdate: '2014-03-15', positions: ['P', 'SS'], throws: 'R' }),   // age 12
    p2: CT.model.Player({ id: 'plr_fix_p2', name: 'Mid Teen', birthdate: '2011-04-30', positions: ['P', 'C'], throws: 'R' }),      // age 15
    p3: CT.model.Player({ id: 'plr_fix_p3', name: 'Vet Senior', birthdate: '2008-09-01', positions: ['P'], throws: 'L' }),         // age 17
    p4: CT.model.Player({ id: 'plr_fix_p4', name: 'Hit Kid', birthdate: '2013-01-20', positions: ['OF'], bats: 'L' }),             // age 13
    p5: CT.model.Player({ id: 'plr_fix_p5', name: 'Streak Arm', birthdate: '2010-02-10', positions: ['P'] })                       // age 16
  };
  Object.values(players).forEach(p => CT.store.insert('players', p));
  out.bands = j(Object.fromEntries(Object.entries(players).map(([k, p]) => [k, CT.model.bandFor(p)])));
  out.validate = {
    ok: j(CT.model.validatePlayer({ name: 'Fine Kid', birthdate: '2012-01-01', positions: ['1B'] })),
    bad: j(CT.model.validatePlayer({ name: '', birthdate: 'not-a-date' }))
  };

  // ---- workload logs ---------------------------------------------------------
  const wl = (pid, day, pitches, outs, extra) => CT.store.append('workloadLogs',
    CT.model.WorkloadLog(Object.assign({ playerId: pid, date: iso(day), pitches, outs: outs || 0, type: 'game' }, extra || {})));
  // p1: same-day outing today (40 pitches) — remainingToday math, building ACWR
  wl('plr_fix_p1', 0, 40, 6);
  // p2: 70-pitch outing 2 days ago → 3 rest days needed → red, 1 day until eligible
  wl('plr_fix_p2', -2, 70, 12);
  // p3: 5 weeks of steady history (established chronic) + an acute spike this week
  [-35, -32, -28, -25, -21, -18, -14, -11, -8].forEach(d => wl('plr_fix_p3', d, 30, 6));
  [-6, -4, -1].forEach(d => wl('plr_fix_p3', d, 45, 9));
  // p5: three consecutive pitching days ending yesterday
  [-3, -2, -1].forEach(d => wl('plr_fix_p5', d, 15, 3));

  const logs = pid => CT.store.byPlayer('workloadLogs', pid);
  out.pitchsmart = j({
    p1: CT.pitchsmart.evaluate(players.p1, logs('plr_fix_p1'), { asOf: TODAY }),
    p2: CT.pitchsmart.evaluate(players.p2, logs('plr_fix_p2'), { asOf: TODAY }),
    p3: CT.pitchsmart.evaluate(players.p3, logs('plr_fix_p3'), { asOf: TODAY }),
    p4: CT.pitchsmart.evaluate(players.p4, logs('plr_fix_p4'), { asOf: TODAY }),
    p5: CT.pitchsmart.evaluate(players.p5, logs('plr_fix_p5'), { asOf: TODAY }),
    restTable: CT.pitchsmart.restRequired('15-16U', 70),
    dailyMax: CT.pitchsmart.dailyMax('11-12U')
  });

  // ---- benchmarks -------------------------------------------------------------
  out.benchmarks = j({
    ev80_1314: CT.benchmarks.percentileFor('13-14U', 'exitVeloMax', 80),
    fv72_1516: CT.benchmarks.percentileFor('15-16U', 'fastballVelo', 72),
    sixty_75_1112: CT.benchmarks.percentileFor('11-12U', 'sixtyYard', 8.2),
    missing: CT.benchmarks.percentileFor('13-14U', 'noSuchKey', 50)
  });

  // ---- assessment + readings (drives recommend percentiles) -------------------
  const sess = CT.store.insert('assessmentSessions', CT.model.AssessmentSession({
    id: 'as_fix_1', playerId: 'plr_fix_p2', date: iso(-7), modules: ['hitting', 'throwing']
  }));
  [['exitVeloMax', 88], ['batSpeed', 68], ['fastballVelo', 78], ['maxThrowDist', 250]].forEach(([k, v]) =>
    CT.store.append('metricReadings', CT.model.MetricReading({
      playerId: 'plr_fix_p2', assessmentSessionId: sess.id, metricKey: k, value: v, source: 'assessment'
    })));
  out.latestMetric = j({
    ev: CT.store.latestMetric('plr_fix_p2', 'exitVeloMax'),
    lastAssessed: CT.store.lastAssessmentDate('plr_fix_p2')
  });

  // ---- generator: recommend / eligibility / generate / audit -------------------
  out.recommend = j({
    p1: CT.generator.recommend(players.p1),
    p2: CT.generator.recommend(players.p2),
    p3: CT.generator.recommend(players.p3)
  });
  out.eligibility = j({
    veloUnder13: CT.generator.eligibility(players.p1, 'thr-velo', {}),
    velo15: CT.generator.eligibility(players.p2, 'thr-velo', {}),
    velo17: CT.generator.eligibility(players.p3, 'thr-velo', {}),
    veloInSeason: CT.generator.eligibility(players.p3, 'thr-velo', { inSeason: true }),
    ouBats13: CT.generator.eligibility(players.p4, 'hit-batspeed', {}),
    ouBats17inSeason: CT.generator.eligibility(players.p3, 'hit-batspeed', { inSeason: true }),
    rfs16: CT.generator.eligibility(players.p5, 'thr-rfs', {}),
    contact12: CT.generator.eligibility(players.p1, 'hit-contact', {}),
    unknown: CT.generator.eligibility(players.p2, 'no-such-goal', {})
  });

  const plans = {
    contact12: CT.generator.generate(players.p1, { goalId: 'hit-contact', startDate: iso(7) }),
    veloBlockedUnder13: CT.generator.generate(players.p1, { goalId: 'thr-velo', startDate: iso(7) }),
    velo15NoConfirm: CT.generator.generate(players.p2, { goalId: 'thr-velo', startDate: iso(7) }),
    velo15: CT.generator.generate(players.p2, {
      goalId: 'thr-velo', startDate: iso(7),
      confirmations: { maturityConfirmed: true, painFree: true, annualCalendarOk: true, physicianCleared: true, minus3Bat: true }
    }),
    velo17: CT.generator.generate(players.p3, {
      goalId: 'thr-velo', startDate: iso(7),
      confirmations: { maturityConfirmed: true, painFree: true, annualCalendarOk: true, physicianCleared: true, minus3Bat: true }
    }),
    armcarePreflight: CT.generator.generate(players.p2, { goalId: 'thr-armcare', startDate: TODAY,
      confirmations: { painFree: true, annualCalendarOk: true } }) // p2 is mid-rest → start date must move
  };
  out.generate = j(plans);
  out.audit = j({
    contact12: plans.contact12.ok ? CT.generator.audit(plans.contact12) : null,
    velo15: plans.velo15.ok ? CT.generator.audit(plans.velo15) : null,
    velo17: plans.velo17.ok ? CT.generator.audit(plans.velo17) : null,
    empty: CT.generator.audit(null)
  });
  out.rulesVersion = plans.velo15.ok && plans.velo15.program && plans.velo15.program.generatorMeta
    ? plans.velo15.program.generatorMeta.rulesVersion : null;

  // ---- commit + programs adherence ---------------------------------------------
  if (plans.velo15.ok) {
    const committed = CT.generator.commit(players.p2, plans.velo15);
    out.commit = j({
      programSource: committed.program.source,
      assignmentStatus: committed.assignment.status,
      rulesVersion: committed.program.generatorMeta ? committed.program.generatorMeta.rulesVersion : null,
      readiness: CT.store.getPlayer('plr_fix_p2').readiness
    });
  }
  // a plain manual program ending in the past → auto-complete sweep must close it
  const oldProg = CT.store.insert('programs', CT.model.Program({
    id: 'prg_fix_old', name: 'Old Block', weeks: 2,
    days: [{ weekIndex: 0, dayIndex: 0, title: 'D1', intensity: 'medium', items: [{ kind: 'step', text: 'Tee work' }] }]
  }));
  const oldAsg = CT.store.insert('programAssignments', CT.model.ProgramAssignment({
    id: 'asg_fix_old', playerId: 'plr_fix_p4', programId: 'prg_fix_old',
    startDate: iso(-30), daysOfWeek: [1, 3], status: 'active'
  }));
  // an active assignment with logs → adherence math
  const actProg = CT.store.insert('programs', CT.model.Program({
    id: 'prg_fix_act', name: 'Active Block', weeks: 4,
    days: [
      { weekIndex: 0, dayIndex: 0, title: 'D1', intensity: 'medium', items: [{ kind: 'step', text: 'Throw' }] },
      { weekIndex: 0, dayIndex: 1, title: 'D2', intensity: 'low', items: [{ kind: 'step', text: 'Band' }] }
    ]
  }));
  const actAsg = CT.store.insert('programAssignments', CT.model.ProgramAssignment({
    id: 'asg_fix_act', playerId: 'plr_fix_p3', programId: 'prg_fix_act',
    startDate: iso(-14), daysOfWeek: [1, 4], status: 'active'
  }));
  CT.store.insert('sessionLogs', CT.model.SessionLog({
    id: 'sl_fix_1', playerId: 'plr_fix_p3', assignmentId: 'asg_fix_act', date: iso(-14), rpe: 6
  }));
  CT.store.insert('sessionLogs', CT.model.SessionLog({
    id: 'sl_fix_2', playerId: 'plr_fix_p3', assignmentId: 'asg_fix_act', date: iso(-10), rpe: 5
  }));
  autoComplete();
  out.programs = j({
    endedStatus: CT.store.getById('programAssignments', 'asg_fix_old').status,
    activeStatus: CT.store.getById('programAssignments', 'asg_fix_act').status,
    isEndedOld: CT.programs.isEnded(oldProg, oldAsg),
    expectedOld: CT.programs.expectedSessions(oldProg, oldAsg, TODAY),
    expectedAct: CT.programs.expectedSessions(actProg, actAsg, TODAY),
    adherence: CT.programs.adherenceFor(actProg, actAsg,
      CT.store.all('sessionLogs').filter(s => s.assignmentId === 'asg_fix_act'), TODAY),
    weekIndex: CT.programs.weekIndexFor(actAsg, TODAY),
    templates: CT.programs.templates().map(t => t.id).sort()
  });

  // ---- lesson (v4) + workload append -------------------------------------------
  const lesson = CT.store.insert('sessionLogs', CT.model.SessionLog({
    id: 'sl_fix_lesson', playerId: 'plr_fix_p4', focus: 'hitting', date: TODAY, notes: 'Tee + soft toss'
  }));
  out.lesson = j({ focus: lesson.focus, assignmentId: lesson.assignmentId || null });

  // ---- stats ---------------------------------------------------------------------
  const bat = [
    CT.model.BattingStatLine({ playerId: 'plr_fix_p4', gameId: 'gm_x', pa: 4, ab: 3, h: 2, dbl: 1, hr: 0, bb: 1, so: 1, rbi: 2, r: 1, sb: 1, hbp: 0, sf: 0 }),
    CT.model.BattingStatLine({ playerId: 'plr_fix_p4', gameId: 'gm_y', pa: 5, ab: 5, h: 1, tpl: 1, so: 2, rbi: 1, r: 0 })
  ];
  const pit = [
    CT.model.PitchingAppearance({ playerId: 'plr_fix_p3', gameId: 'gm_x', outs: 15, h: 3, r: 2, er: 1, bb: 2, so: 7, pitches: 78, strikes: 51, bf: 20 })
  ];
  out.stats = j({
    batting: CT.stats.battingFromLines(bat),
    pitching: CT.stats.pitchingFromApps(pit, 7),
    ipFmt: CT.stats.formatIP(15)
  });

  // ---- io-core envelope / import validation ---------------------------------------
  const exported = CT.store.exportAll();
  out.exportEnvelope = j({
    app: exported.app, schemaVersion: exported.schemaVersion,
    players: exported.players.length, drills: exported.drills.length,
    hasTrash: 'trash' in exported,
    keys: Object.keys(exported).sort()
  });

  // v2 payload migration (pure file path — no localStorage involved)
  const v2 = {
    app: 'coach-tracker', schemaVersion: 2,
    players: [{ id: 'plr_v2_1', name: 'Legacy Kid', birthdate: '2012-08-01', positions: ['p'], ageBand: '11-12U' }],
    games: [{ id: 'gm_v2_1', opponent: 'Hawks', date: iso(-40), notes: 'Good game #CTGAMEMETA#{"ipg":6,"final":true,"v":2,"dec":{"win":"plr_v2_1"}}' }],
    workloadLogs: [{ id: 'wl_v2_1', playerId: 'plr_v2_1', date: iso(-40), pitches: 45, notes: 'strong [box:gm_v2_1] outing' }],
    dailyCheckIns: [{ id: 'chk_v2_1', playerId: 'plr_v2_1', date: iso(-5), armPain: true, notes: 'Arm pain reported: 4/10' }],
    drills: [{ id: 'drl_v2_1', name: 'Old Drill', category: 'Mobility', defaultNotes: 'stretch it out' }],
    lessons: []
  };
  out.migrate = j({
    isV2: CT.migrate.isV2(v2),
    isV4NotV2: CT.migrate.isV2(exported),
    migrated: CT.migrate.fromV2(v2)
  });

  // ---- delete cascade + trash -------------------------------------------------------
  const snap = CT.store.playerSnapshot('plr_fix_p2');
  out.cascade = j({
    snapshotCounts: Object.fromEntries(Object.entries(snap.removed).map(([k, v]) => [k, v.length])),
    playerName: snap.player.name
  });
  CT.store.deletePlayerCascade('plr_fix_p2');
  out.cascade.afterDelete = j({
    players: CT.store.all('players').length,
    p2Readings: CT.store.byPlayer('metricReadings', 'plr_fix_p2').length,
    p2Assignments: CT.store.byPlayer('programAssignments', 'plr_fix_p2').length
  });
  CT.store.stashTrash(snap);
  out.cascade.trashPeek = !!CT.store.peekTrash();
  CT.store.restoreTrash();
  out.cascade.afterRestore = j({
    players: CT.store.all('players').length,
    p2Back: !!CT.store.getPlayer('plr_fix_p2')
  });

  // ---- import round-trip ----------------------------------------------------------
  CT.store.importAll(exported);
  out.roundTrip = j({
    players: CT.store.all('players').length,
    drills: CT.store.all('drills').length,
    settingsOrg: CT.store.getSettings().orgName
  });

  return out;
}

module.exports = { run, TODAY, iso };
