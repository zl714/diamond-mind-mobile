/* derive.js — TRANSLITERATED derivation helpers from the web app's rebuild
   files (views/dashboard.js, views/alerts.js, views/player.js,
   views/players.js, views/session-log.js, charts.js savantColor).
   Pure logic over the ported CT core — NO DOM, NO React. Plain CommonJS so
   the golden-style jest suite (node, no babel) can verify it directly.
   Every function mirrors its web source line-for-line where possible; the
   only adaptations are (a) returning data instead of HTML and (b) replacing
   CSS-var tones with semantic tone keys ('ok' | 'warn' | 'danger' | 'accent'
   | 'neutral') that map onto lib/theme quads. */
'use strict';

const CT = require('../core');

const ASSESS_STALE_DAYS = 21;

// ---------------------------------------------------------------------------
// savantColor — transliterated from web js/charts.js (THEME.pctCold/Mid/Hot).
// The Savant percentile ramp is NEVER used for brand chrome.
// ---------------------------------------------------------------------------
const PCT_COLD = '#3D6FB4';
const PCT_MID = '#98A2AE';
const PCT_HOT = '#D22D49';

function savantColor(pct) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0)) / 100;
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mix(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; }
  const cold = hex(PCT_COLD), mid = hex(PCT_MID), hot = hex(PCT_HOT);
  return p < 0.5 ? mix(cold, mid, p / 0.5) : mix(mid, hot, (p - 0.5) / 0.5);
}

// ---------------------------------------------------------------------------
// small shared helpers (dashboard.js / player.js)
// ---------------------------------------------------------------------------
function relShort(iso) {
  const n = CT.daysAgo(iso);
  if (n == null) return '';
  if (n <= 0) return 'today';
  if (n < 7) return n + 'd';
  if (n < 30) return Math.round(n / 7) + 'w';
  if (n < 365) return Math.round(n / 30) + 'mo';
  return Math.round(n / 365) + 'y';
}

function dayLabel(iso) {
  const n = CT.daysAgo(iso);
  if (n == null) return iso;
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  return CT.formatDate(iso);
}

function latestCheckIn(playerId) {
  const rows = CT.store.byPlayer('dailyCheckIns', playerId);
  if (!rows.length) return null;
  return rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-1)[0];
}

function latestAnthro(playerId) {
  const rows = CT.store.byPlayer('anthroReadings', playerId);
  if (!rows.length) return null;
  return rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-1)[0];
}

function heightStr(inches) {
  if (inches == null) return null;
  return Math.floor(inches / 12) + "'" + Math.round(inches % 12) + '"';
}

function round1(v) { return Math.round(Number(v) * 10) / 10; }

// Non-voided readings for one metric, oldest -> newest (player.js).
function metricReadings(playerId, metricKey) {
  return CT.store.byPlayer('metricReadings', playerId)
    .filter(function (r) { return r.metricKey === metricKey && !r.voided; })
    .sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
}

function bestOf(readings, lowerBetter) {
  if (!readings.length) return null;
  return readings.reduce(function (best, r) {
    if (best == null) return r.value;
    return lowerBetter ? Math.min(best, r.value) : Math.max(best, r.value);
  }, null);
}

// ---------------------------------------------------------------------------
// dashboard rollup — verbatim logic from views/dashboard.js rollup()
// ---------------------------------------------------------------------------
function rollup(players) {
  const pitchers = players.filter(function (p) { return CT.model.isPitcher(p); });
  let cleared = 0, resting = 0, caution = 0;
  const attention = {}; // playerId -> true (distinct affected players)
  pitchers.forEach(function (p) {
    const v = CT.pitchsmart.evaluate(p, CT.store.byPlayer('workloadLogs', p.id));
    if (v.status === 'green') cleared++;
    if (v.status === 'yellow') caution++;
    if (v.status === 'red') { resting++; attention[p.id] = true; }
  });
  let pain = 0, overdue = 0;
  players.forEach(function (p) {
    const c = latestCheckIn(p.id);
    if (c && c.armPain && CT.daysAgo(c.date) <= ASSESS_STALE_DAYS) { pain++; attention[p.id] = true; }
    const last = CT.store.lastAssessmentDate(p.id);
    const days = last ? CT.daysAgo(last) : null;
    if (!last || days > ASSESS_STALE_DAYS) { overdue++; attention[p.id] = true; }
  });
  return {
    pitchers: pitchers.length, cleared: cleared, resting: resting, caution: caution,
    pain: pain, overdue: overdue,
    attentionCount: Object.keys(attention).length,
    attentionIds: Object.keys(attention)
  };
}

// Hero status parts (views/dashboard.js heroHtml, data form).
function heroStatus(r, alerts) {
  const red = alerts.filter(function (a) { return a.severity === 'red'; }).length;
  const parts = [];
  if (r.resting) parts.push(r.resting + ' resting arm' + (r.resting === 1 ? '' : 's'));
  if (r.pain) parts.push(r.pain + ' pain flag' + (r.pain === 1 ? '' : 's'));
  if (r.overdue) parts.push(r.overdue + ' assessment' + (r.overdue === 1 ? '' : 's') + ' overdue');

  if (r.attentionCount === 0 && !alerts.length) {
    return {
      tone: 'accent', status: 'All clear',
      sub: 'Every arm is within Pitch Smart limits and assessments are current. Keep logging sessions to keep it honest.'
    };
  }
  const critical = r.resting > 0 || r.pain > 0 || red > 0;
  const n = Math.max(r.attentionCount, 1);
  return {
    tone: critical ? 'danger' : 'warn',
    status: CT.plural(n, 'player') + (n === 1 ? ' needs' : ' need') + ' attention',
    sub: parts.length ? parts.join(' · ') : (alerts.length + ' active flag' + (alerts.length === 1 ? '' : 's'))
  };
}

// First-run gate (views/dashboard.js render()).
function isFresh() {
  const players = CT.store.getPlayers();
  return !players.length ||
    (!CT.store.all('assessmentSessions').length && !CT.store.all('programAssignments').length &&
     !CT.store.all('games').length && !CT.store.all('sessionLogs').length);
}

function onboardingState() {
  return {
    hasPlayers: CT.store.getPlayers().length > 0,
    hasBaseline: CT.store.all('assessmentSessions').length > 0 || CT.store.all('sessionLogs').length > 0,
    hasProgram: CT.store.all('programAssignments').length > 0
  };
}

// ---------------------------------------------------------------------------
// today's due program sessions — verbatim from views/dashboard.js dueTodayRows()
// ---------------------------------------------------------------------------
function dueTodayRows() {
  const todayDow = new Date().getDay();
  const todayStr = CT.todayISO();
  const rows = [];
  CT.store.query('programAssignments', function (a) { return a.status === 'active'; }).forEach(function (a) {
    const prog = CT.store.getById('programs', a.programId);
    const player = CT.store.getPlayer(a.playerId);
    if (!prog || !player) return;
    if ((prog.daysPerWeek || 0) === 0) return;                    // overlay — nothing to log
    if (a.startDate && a.startDate > todayStr) return;            // hasn't started
    if (CT.programs.isEnded(prog, a, todayStr)) return;           // block is over — nothing due
    if (a.daysOfWeek && a.daysOfWeek.length && a.daysOfWeek.indexOf(todayDow) < 0) return;
    const logged = CT.store.where('sessionLogs', 'assignmentId', a.id)
      .some(function (l) { return l.date === todayStr; });
    const wk = CT.programs.weekIndexFor(a, prog);
    rows.push({ assignment: a, player: player, program: prog, logged: logged, week: wk });
  });
  rows.sort(function (x, y) { return (x.logged === y.logged) ? (x.player.name < y.player.name ? -1 : 1) : (x.logged ? 1 : -1); });
  return rows;
}

// ---------------------------------------------------------------------------
// team-wide activity feed — from views/dashboard.js buildEvents()
// dot css-vars -> semantic kind keys: session | assessment | pain | game
// ---------------------------------------------------------------------------
function battingSummaryShort(l) {
  const seg = (l.h || 0) + '-' + (l.ab || 0);
  const ex = [];
  if (l.hr) ex.push(l.hr + ' HR'); if (l.bb) ex.push(l.bb + ' BB'); if (l.rbi) ex.push(l.rbi + ' RBI');
  return seg + (ex.length ? ', ' + ex.join(', ') : '');
}

function buildDashboardEvents(players) {
  const store = CT.store, model = CT.model, stats = CT.stats;
  const events = [];
  const nameOf = {};
  players.forEach(function (p) { nameOf[p.id] = p.name; });

  players.forEach(function (p) {
    store.sessionLogsForPlayer(p.id).forEach(function (l) {
      const n = (l.extraDrillIds || []).length;
      let title, fallback;
      if (l.assignmentId) {
        const a = store.getById('programAssignments', l.assignmentId);
        const prog = a ? store.getById('programs', a.programId) : null;
        title = p.name + ' — session';
        fallback = (prog ? prog.name : 'Program') + ' session' + (l.throws ? ' · ' + l.throws + ' throws' : '');
      } else {
        const focusLabel = l.focus ? (model.SESSION_FOCUS_LABELS[l.focus] || l.focus) : null;
        title = p.name + ' — lesson' + (focusLabel ? ' (' + focusLabel + ')' : '');
        const nums = store.byPlayer('metricReadings', p.id)
          .filter(function (r) { return r.sessionLogId === l.id && !r.voided; })
          .map(function (r) {
            const m = model.metric(r.metricKey);
            return (m ? m.label : r.metricKey) + ' ' + r.value + (m && m.unit ? ' ' + m.unit : '');
          });
        fallback = nums.length ? nums.join(' · ')
          : (n ? n + ' drill' + (n === 1 ? '' : 's') + ' worked' : 'Coaching lesson');
      }
      events.push({ date: l.date, sort: l.date + '_2', kind: 'session', pid: p.id,
        title: title, outcome: l.notes || fallback });
    });
    store.byPlayer('assessmentSessions', p.id).forEach(function (a) {
      const rs = store.byPlayer('metricReadings', p.id).filter(function (r) { return r.assessmentSessionId === a.id && !r.voided; });
      const typeLabel = a.type === 'showcase' ? 'showcase' : 'assessment';
      events.push({ date: a.date, sort: a.date + '_3', kind: 'assessment', pid: p.id,
        title: p.name + ' — ' + typeLabel + ' logged',
        outcome: (a.location ? a.location + ' · ' : '') + rs.length + ' metric' + (rs.length === 1 ? '' : 's') + ' captured' });
    });
    const c = latestCheckIn(p.id);
    if (c && c.armPain) {
      events.push({ date: c.date, sort: c.date + '_5', kind: 'pain', pid: p.id,
        title: p.name + ' — arm pain reported' + (c.painLocation ? ' (' + c.painLocation + ')' : ''),
        outcome: 'Auto-escalated — hold throwing and refer to a clinician.' });
    }
  });

  CT.store.all('games').forEach(function (g) {
    const bat = CT.store.where('battingStatLines', 'gameId', g.id);
    const pit = CT.store.where('pitchingAppearances', 'gameId', g.id);
    const parts = [];
    bat.slice(0, 2).forEach(function (l) { parts.push((nameOf[l.playerId] || 'Player').split(' ').slice(-1)[0] + ' ' + battingSummaryShort(l)); });
    pit.slice(0, 2).forEach(function (l) { parts.push((nameOf[l.playerId] || 'Player').split(' ').slice(-1)[0] + ' ' + stats.formatIP(l.outs) + ' IP, ' + (l.so || 0) + ' K'); });
    const result = g.scoreFor == null ? 'Scheduled' :
      (g.scoreFor > g.scoreAgainst ? 'W' : (g.scoreFor < g.scoreAgainst ? 'L' : 'T')) + ' ' + g.scoreFor + '–' + g.scoreAgainst;
    events.push({ date: g.date, sort: g.date + '_1', kind: 'game', gid: g.id,
      title: 'Game ' + (g.homeAway === 'away' ? '@ ' : 'vs ') + (g.opponent || 'TBD'),
      outcome: result + (parts.length ? ' · ' + parts.join(' · ') : '') });
  });

  events.sort(function (a, b) { return a.sort < b.sort ? 1 : (a.sort > b.sort ? -1 : 0); });
  return events;
}

// ---------------------------------------------------------------------------
// alerts.build — verbatim logic from views/alerts.js (buildAlerts)
// ---------------------------------------------------------------------------
const SORENESS_FLAG = 6;
const CHECKIN_WINDOW_DAYS = 21;
const ADHERENCE_RED = 0.5;
const ADHERENCE_YELLOW = 0.75;
const ADHERENCE_MIN_SESSIONS = 3;

const CAT_LABEL = { pain: 'Pain', pitchsmart: 'Pitch Smart', acwr: 'Workload', adherence: 'Adherence' };

function byDateDesc(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }

function makeAlert(o) {
  return {
    category: o.category,
    categoryLabel: CAT_LABEL[o.category] || o.category,
    severity: o.severity, // 'red' | 'yellow'
    playerId: o.playerId,
    playerName: o.playerName,
    title: o.title,
    detail: o.detail || '',
    date: o.date || CT.todayISO(),
    link: o.category === 'adherence' ? 'programs' : 'armsafety'
  };
}

function painAlerts(players) {
  const out = [];
  const checkins = CT.store.all('dailyCheckIns');
  players.forEach(function (p) {
    const rows = checkins.filter(function (c) { return c.playerId === p.id; }).slice().sort(byDateDesc);
    if (!rows.length) return;
    const c = rows[0]; // most recent counts
    if (CT.daysAgo(c.date) > CHECKIN_WINDOW_DAYS) return;
    if (c.armPain) {
      const level = c.painLevel != null ? c.painLevel + '/10' : '';
      out.push(makeAlert({
        category: 'pain', severity: 'red', playerId: p.id, playerName: p.name, date: c.date,
        title: 'Arm pain reported' + (level ? ' ' + level : '') + (c.painLocation ? ' (' + c.painLocation + ')' : ''),
        detail: 'Auto-escalated from daily check-in — shut down throwing and recommend a medical referral before return-to-throw.'
      }));
    } else if (Number(c.soreness) >= SORENESS_FLAG) {
      out.push(makeAlert({
        category: 'pain', severity: 'yellow', playerId: p.id, playerName: p.name, date: c.date,
        title: 'Elevated soreness (' + c.soreness + '/10)',
        detail: 'Reported fatigue ' + (c.fatigue != null ? c.fatigue + '/10' : 'n/a') +
          (c.sleepHours != null ? ', sleep ' + c.sleepHours + 'h' : '') + '. Monitor before loading up.'
      }));
    }
  });
  return out;
}

function workloadAlerts(players) {
  const out = [];
  players.forEach(function (p) {
    const logs = CT.store.byPlayer('workloadLogs', p.id);
    if (!logs.length) return;
    const v = CT.pitchsmart.evaluate(p, logs);
    const lastDate = v.lastOuting ? v.lastOuting.date : CT.todayISO();
    const today = CT.todayISO();

    if (v.daysUntilEligible > 0 && v.lastOuting) {
      out.push(makeAlert({
        category: 'pitchsmart', severity: 'red', playerId: p.id, playerName: p.name, date: lastDate,
        title: 'Insufficient rest — not cleared to pitch',
        detail: 'Threw ' + v.lastOuting.pitches + ' pitches on ' + CT.formatDate(v.lastOuting.date) +
          ' (' + v.ageBand + '): requires ' + CT.plural(v.lastOuting.restNeeded, 'day') + ' rest. Eligible in ' +
          CT.plural(v.daysUntilEligible, 'day') + '.'
      }));
    }
    if (v.thrownToday >= v.dailyMax) {
      out.push(makeAlert({
        category: 'pitchsmart', severity: 'red', playerId: p.id, playerName: p.name, date: today,
        title: 'Over daily pitch max',
        detail: 'Threw ' + v.thrownToday + ' pitches today — at/over the ' + v.dailyMax + '-pitch max for ' + v.ageBand + '.'
      }));
    }
    if (v.consecutiveStreak >= 3) {
      out.push(makeAlert({
        category: 'pitchsmart', severity: 'red', playerId: p.id, playerName: p.name, date: today,
        title: '3+ consecutive pitching days',
        detail: 'Pitched ' + v.consecutiveStreak + ' straight days — violates the no-3-consecutive-days rule. Mandatory rest.'
      }));
    } else if (v.consecutiveDayWarning) {
      out.push(makeAlert({
        category: 'pitchsmart', severity: 'yellow', playerId: p.id, playerName: p.name, date: today,
        title: 'Back-to-back pitching days',
        detail: 'On a ' + v.consecutiveStreak + '-day streak — a 3rd straight pitching day is not allowed.'
      }));
    }
    if (v.overInningsCap) {
      out.push(makeAlert({
        category: 'pitchsmart', severity: 'red', playerId: p.id, playerName: p.name, date: today,
        title: 'Over annual innings cap',
        detail: 'Rolling 12-month innings (' + v.rolling12moInnings.toFixed(1) + ') exceeds the ' +
          v.inningsCap + '-inning cap. Needs extended time off competitive throwing.'
      }));
    }
    // ACWR 'building' zone (ratio null) never alerts — rule ported exactly.
    if (v.acwr && v.acwr.ratio != null) {
      if (v.acwr.zone === 'danger') {
        out.push(makeAlert({
          category: 'acwr', severity: 'yellow', playerId: p.id, playerName: p.name, date: today,
          title: 'Workload jumped too fast',
          detail: 'This week\'s throwing is ' + v.acwr.ratio.toFixed(1) + '× the recent 4-week average — a rapid ' +
            'jump that raises injury risk. Ease the build before loading up again.'
        }));
      } else if (v.acwr.zone === 'caution') {
        out.push(makeAlert({
          category: 'acwr', severity: 'yellow', playerId: p.id, playerName: p.name, date: today,
          title: 'Workload climbing quickly',
          detail: 'This week\'s throwing is ' + v.acwr.ratio.toFixed(1) + '× the recent 4-week average — ramping a touch fast. Ease the build.'
        }));
      }
    }
  });
  return out;
}

function adherenceAlerts() {
  const out = [];
  const todayStr = CT.todayISO();
  CT.store.all('programAssignments').forEach(function (a) {
    if (a.status === 'paused' || a.status === 'completed') return;
    const prog = CT.store.getById('programs', a.programId);
    if (!prog) return;
    if (CT.programs.isEnded(prog, a, todayStr)) return;
    const logs = CT.store.where('sessionLogs', 'assignmentId', a.id);
    const adh = CT.programs.adherenceFor(prog, a, logs, todayStr);
    if (adh.due < ADHERENCE_MIN_SESSIONS) return;
    const pct = adh.done / adh.due;
    if (pct >= ADHERENCE_YELLOW) return;

    const player = CT.store.getPlayer(a.playerId);
    if (!player) return;
    const lastLog = logs.slice().sort(byDateDesc)[0];
    const sev = pct < ADHERENCE_RED ? 'red' : 'yellow';
    out.push(makeAlert({
      category: 'adherence', severity: sev, playerId: player.id, playerName: player.name,
      date: lastLog ? lastLog.date : todayStr,
      title: 'Low program adherence',
      detail: (prog.name || 'Program') + ': ' + adh.done + '/' + adh.due + ' due sessions logged (' +
        Math.round(pct * 100) + '%). Check in on warm-up / arm-care follow-through.'
    }));
  });
  return out;
}

function buildAlerts() {
  const players = CT.store.getPlayers();
  const all = painAlerts(players).concat(workloadAlerts(players)).concat(adherenceAlerts());
  const order = { red: 0, yellow: 1 };
  all.sort(function (a, b) {
    const s = (order[a.severity] || 9) - (order[b.severity] || 9);
    return s !== 0 ? s : byDateDesc(a, b);
  });
  return all;
}

// ---------------------------------------------------------------------------
// player profile — tools / grade / clearance / events (views/player.js)
// ---------------------------------------------------------------------------
const TOOL_KEYS = ['exitVeloMax', 'batSpeed', 'fastballVelo', 'infieldVelo',
  'outfieldVelo', 'sixtyYard', 'proAgility', 'popTime'];

function buildTools(player, band) {
  if (!band) return [];
  const tools = [];
  TOOL_KEYS.forEach(function (key) {
    const rs = metricReadings(player.id, key);
    if (!rs.length) return;
    const latest = rs[rs.length - 1];
    const pct = CT.benchmarks.percentileFor(band, key, latest.value);
    if (pct == null) return;
    const m = CT.model.metric(key);
    tools.push({ key: key, label: m.label, unit: m.unit, value: latest.value, pct: pct });
  });
  return tools;
}

function gradeFromTools(tools) {
  if (!tools.length) return null;
  const avg = tools.reduce(function (s, t) { return s + t.pct; }, 0) / tools.length;
  const grade = Math.round(20 + (avg / 100) * 60); // 20-80 scouting scale
  const band = grade >= 55 ? 'plus' : (grade >= 45 ? 'average' : 'developing');
  return { grade: grade, avgPct: Math.round(avg), band: band, n: tools.length };
}

// Signed-delta tone (player.js deltaParts): tone keys instead of CSS vars.
function deltaParts(net, lowerBetter, raw) {
  const improved = lowerBetter ? net < 0 : net > 0;
  let tone, glyph;
  if (net === 0) { tone = 'neutral'; glyph = 'minus'; }
  else if (improved) { tone = 'ok'; glyph = 'up'; }
  else { tone = 'danger'; glyph = 'down'; }
  const sign = net > 0 ? '+' : (net < 0 ? '−' : '');
  const mag = raw ? Math.abs(net) : round1(Math.abs(net));
  return { tone: tone, glyph: glyph, sign: sign, mag: mag };
}

function devDelta(player) {
  const sum = round1(CT.store.sessionLogsForPlayer(player.id).reduce(function (s, l) {
    return s + (l.ratingDelta || 0);
  }, 0));
  if (sum === 0) return null;
  return Object.assign({ net: sum }, deltaParts(sum, false, false));
}

function clearance(p) {
  if (!CT.model.isPitcher(p)) return { dot: 'neutral', label: 'Position player', v: null };
  const v = CT.pitchsmart.evaluate(p, CT.store.byPlayer('workloadLogs', p.id));
  let label;
  if (v.status === 'red') label = v.daysUntilEligible > 0 ? 'Resting (' + v.daysUntilEligible + 'd)' : 'Not cleared';
  else if (v.status === 'yellow') label = 'Caution';
  else label = 'Cleared to pitch';
  return { dot: v.status, label: label, v: v };
}

// Roster pills (views/players.js painPill / clearancePill / assessBadge).
function rosterStatus(p) {
  const out = { pain: null, clearance: null, assess: null };
  const c = latestCheckIn(p.id);
  if (c && c.armPain && CT.daysAgo(c.date) <= ASSESS_STALE_DAYS) {
    out.pain = { label: 'Pain' + (c.painLevel != null ? ' ' + c.painLevel + '/10' : ''), tone: 'danger' };
  }
  const logs = CT.store.byPlayer('workloadLogs', p.id);
  if (CT.model.isPitcher(p) || logs.length) {
    const v = CT.pitchsmart.evaluate(p, logs);
    if (v.status === 'red') {
      out.clearance = { label: v.daysUntilEligible > 0 ? 'Resting ' + v.daysUntilEligible + 'd' : 'Not cleared', tone: 'danger', status: 'red' };
    } else if (v.status === 'yellow') {
      out.clearance = { label: 'Caution', tone: 'warn', status: 'yellow' };
    } else {
      out.clearance = { label: 'Cleared', tone: 'ok', status: 'green' };
    }
  }
  const last = CT.store.lastAssessmentDate(p.id);
  const days = last ? CT.daysAgo(last) : null;
  if (!last || days > ASSESS_STALE_DAYS) {
    out.assess = { label: last ? 'Assess due' : 'No assessment', tone: 'warn' };
  }
  return out;
}

// Player-scoped activity feed — from views/player.js buildEvents().
function battingSummaryFull(l) {
  const seg = (l.h || 0) + '-' + (l.ab || 0);
  const ex = [];
  if (l.hr) ex.push(l.hr + ' HR');
  if (l.b3) ex.push(l.b3 + ' 3B');
  if (l.b2) ex.push(l.b2 + ' 2B');
  if (l.bb) ex.push(l.bb + ' BB');
  if (l.rbi) ex.push(l.rbi + ' RBI');
  if (l.sb) ex.push(l.sb + ' SB');
  return seg + (ex.length ? ', ' + ex.join(', ') : '');
}

function buildPlayerEvents(player) {
  const store = CT.store, model = CT.model, stats = CT.stats;
  const events = [];

  const allReadings = store.byPlayer('metricReadings', player.id)
    .filter(function (r) { return !r.voided; })
    .sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
  const byKey = {};
  allReadings.forEach(function (r) { (byKey[r.metricKey] = byKey[r.metricKey] || []).push(r); });

  store.byPlayer('assessmentSessions', player.id).forEach(function (a) {
    const rs = allReadings.filter(function (r) { return r.assessmentSessionId === a.id; });
    const deltas = [];
    rs.forEach(function (r) {
      const m = model.metric(r.metricKey);
      if (!m) return;
      const series = byKey[r.metricKey] || [];
      const idx = series.indexOf(r);
      const prev = idx > 0 ? series[idx - 1] : null;
      if (prev && r.value - prev.value !== 0) {
        deltas.push({ label: m.label, net: r.value - prev.value, unit: m.unit, lowerBetter: !!m.lowerBetter });
      }
    });
    const typeLabel = a.type === 'showcase' ? 'Showcase' : (a.type === 'practice' ? 'Practice assessment' : 'Assessment');
    events.push({
      date: a.date, sort: a.date + '_2', kind: 'assessment',
      title: typeLabel + ' logged',
      outcome: (a.location ? a.location + ' · ' : '') + rs.length + ' metric' + (rs.length === 1 ? '' : 's') + ' captured',
      deltas: deltas.slice(0, 4)
    });
  });

  store.sessionLogsForPlayer(player.id).forEach(function (l) {
    const names = (l.extraDrillIds || []).map(function (id) { const d = store.getDrill(id); return d ? d.name : null; }).filter(Boolean);
    const deltas = [];
    allReadings.filter(function (r) { return r.sessionLogId === l.id; }).forEach(function (r) {
      const m = model.metric(r.metricKey);
      if (!m) return;
      const series = byKey[r.metricKey] || [];
      const idx = series.indexOf(r);
      const prev = idx > 0 ? series[idx - 1] : null;
      const net = prev ? Math.round((r.value - prev.value) * 100) / 100 : 0;
      deltas.push({
        label: m.label, net: net, unit: m.unit, lowerBetter: !!m.lowerBetter,
        valueText: r.value + (m.unit ? ' ' + m.unit : ''), first: !prev
      });
    });
    if (l.ratingDelta != null && l.ratingDelta !== 0) {
      deltas.push({ label: 'Rating', net: l.ratingDelta, unit: '', lowerBetter: false, raw: false });
    }
    let progName = null;
    if (l.assignmentId) {
      const a = store.getById('programAssignments', l.assignmentId);
      const prog = a ? store.getById('programs', a.programId) : null;
      progName = prog ? prog.name : 'Program';
    }
    const focusLabel = l.focus ? (model.SESSION_FOCUS_LABELS[l.focus] || l.focus) : null;
    const title = progName
      ? 'Program session — ' + progName + (l.programDayRef ? ' (wk ' + (l.programDayRef.weekIndex + 1) + ')' : '')
      : 'Lesson' + (focusLabel ? ' — ' + focusLabel : '') +
        (names.length ? ' · ' + names.length + ' drill' + (names.length === 1 ? '' : 's') : '');
    const fallback = progName
      ? (l.throws ? l.throws + ' throws logged' : 'Completed')
      : (names.length ? names.join(', ') : 'Coaching lesson');
    events.push({
      date: l.date, sort: l.date + '_1', kind: 'session',
      title: title,
      outcome: l.notes || fallback,
      meta: names.length ? names.join(' · ') : '',
      deltas: deltas.slice(0, 4)
    });
  });

  const bat = store.byPlayer('battingStatLines', player.id);
  const pit = store.byPlayer('pitchingAppearances', player.id);
  const fld = store.byPlayer('fieldingStatLines', player.id);
  const gameIds = {};
  bat.concat(pit).concat(fld).forEach(function (l) { gameIds[l.gameId] = true; });
  Object.keys(gameIds).forEach(function (gid) {
    const g = store.getById('games', gid);
    if (!g) return;
    const parts = [];
    bat.filter(function (l) { return l.gameId === gid; }).forEach(function (l) { parts.push(battingSummaryFull(l)); });
    pit.filter(function (l) { return l.gameId === gid; }).forEach(function (l) {
      parts.push(stats.formatIP(l.outs) + ' IP, ' + (l.so || 0) + ' K, ' + (l.er || 0) + ' ER');
    });
    const result = g.scoreFor > g.scoreAgainst ? 'W' : (g.scoreFor < g.scoreAgainst ? 'L' : 'T');
    events.push({
      date: g.date, sort: g.date + '_0', kind: 'game',
      title: 'Game vs ' + (g.opponent || 'TBD'),
      outcome: result + ' ' + g.scoreFor + '–' + g.scoreAgainst + (parts.length ? ' · ' + parts.join(' · ') : ''),
      deltas: []
    });
  });

  events.sort(function (a, b) { return a.sort < b.sort ? 1 : (a.sort > b.sort ? -1 : 0); });
  return events;
}

// ---------------------------------------------------------------------------
// session-log helpers — from views/session-log.js
// ---------------------------------------------------------------------------
const THIRTY_DEFAULT_BANDS = ['9-10U', '11-12U'];
const BASE_PATHS = [
  { value: '60', label: '60 ft (youth)' }, { value: '70', label: '70 ft' },
  { value: '80', label: '80 ft' }, { value: '90', label: '90 ft (HS+)' }
];

function quickMetricsFor(focus, player) {
  const model = CT.model;
  if (focus === 'hitting') {
    return [
      { key: 'exitVeloMax', context: 'tee' },
      { key: 'batSpeed', context: 'tee' }
    ];
  }
  if (focus === 'throwing') {
    return [
      { key: 'fastballVelo', context: 'bullpen' },
      { key: 'maxThrowDist', context: 'practice' }
    ];
  }
  if (focus === 'speed') {
    const band = model.bandFor(player);
    const key = (band && THIRTY_DEFAULT_BANDS.indexOf(band) >= 0) ? 'thirtyYard' : 'sixtyYard';
    return [{ key: key, context: 'test' }];
  }
  if (focus === 'fielding' && model.isCatcher(player)) {
    return [{ key: 'popTime', context: 'practice', basePath: true }];
  }
  return [];
}

// Live Pitch Smart readout under the throws field: { blocked, v, tone, text }.
function throwsReadout(player, dateISO, throwsN) {
  const v = CT.pitchsmart.evaluate(player, CT.store.byPlayer('workloadLogs', player.id), { asOf: dateISO });
  if (!v.cleared) {
    const why = String(v.reasons[0] || 'Pitch Smart limit').replace(/\.\s*$/, '');
    return { blocked: true, v: v, tone: 'danger', text: 'NOT cleared to throw ' +
      (dateISO === CT.todayISO() ? 'today' : 'on ' + CT.formatDate(dateISO)) + ' — ' + why + '. Save is blocked while throws > 0.' };
  }
  const rem = v.remainingToday;
  if (throwsN != null && throwsN > rem) {
    return { blocked: true, v: v, tone: 'danger', text: throwsN +
      ' throws would exceed the ' + v.dailyMax + '-pitch daily max for ' + v.ageBand + ' (' + rem + ' left). Save is blocked.' };
  }
  return { blocked: false, v: v, tone: 'ok', text: 'Pitch Smart: ' + rem +
    ' of ' + v.dailyMax + ' throws left (' + v.ageBand + ').' };
}

function showThrowsFor(program, player, focus) {
  return program ? program.type === 'throwing' : (CT.model.isPitcher(player) || focus === 'throwing');
}

// Players ordered for the lesson picker: last-logged first, then the rest A-Z.
function playersByRecentLog() {
  const players = CT.store.getPlayers().slice();
  const lastLog = {};
  CT.store.all('sessionLogs').forEach(function (l) {
    if (!lastLog[l.playerId] || l.date > lastLog[l.playerId]) lastLog[l.playerId] = l.date;
  });
  players.sort(function (a, b) {
    const la = lastLog[a.id] || '', lb = lastLog[b.id] || '';
    if (la !== lb) return la < lb ? 1 : -1;
    return a.name < b.name ? -1 : 1;
  });
  return players;
}

module.exports = {
  ASSESS_STALE_DAYS: ASSESS_STALE_DAYS,
  savantColor: savantColor,
  relShort: relShort,
  dayLabel: dayLabel,
  latestCheckIn: latestCheckIn,
  latestAnthro: latestAnthro,
  heightStr: heightStr,
  round1: round1,
  metricReadings: metricReadings,
  bestOf: bestOf,
  rollup: rollup,
  heroStatus: heroStatus,
  isFresh: isFresh,
  onboardingState: onboardingState,
  dueTodayRows: dueTodayRows,
  buildDashboardEvents: buildDashboardEvents,
  buildAlerts: buildAlerts,
  TOOL_KEYS: TOOL_KEYS,
  buildTools: buildTools,
  gradeFromTools: gradeFromTools,
  deltaParts: deltaParts,
  devDelta: devDelta,
  clearance: clearance,
  rosterStatus: rosterStatus,
  buildPlayerEvents: buildPlayerEvents,
  BASE_PATHS: BASE_PATHS,
  quickMetricsFor: quickMetricsFor,
  throwsReadout: throwsReadout,
  showThrowsFor: showThrowsFor,
  playersByRecentLog: playersByRecentLog
};
