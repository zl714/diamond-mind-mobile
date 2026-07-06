/* derive-games.js — TRANSLITERATED games / season-stats logic from the web
   app's rebuild files (views/games.js, views/season.js). Pure logic over the
   ported CT core (CT.store / CT.model / CT.stats) — NO DOM, NO React. Plain
   CommonJS so the node jest suite verifies it directly
   (parity/derive-games.test.js). Mutations (insert/update/remove/append) stay
   in the screens, mirroring derive-programs.js / stage3-kit.tsx convention —
   this module only computes read-side derivations. */
'use strict';

const CT = require('../core');

// ---------------------------------------------------------------------------
// per-game metadata (views/games.js metaOf/defaultIpg/gameIpg)
// ---------------------------------------------------------------------------
function defaultIpg() {
  const season = CT.store.all('seasons')[0] || null;
  const team = CT.store.all('teams')[0] || null;
  const level = (season && season.level) || (team && team.level) || 'youth';
  return CT.model.inningsPerGame(level);
}

function gameIpg(game) { return game.ipg || defaultIpg(); }

function gameLines(game) {
  return {
    bat: CT.store.where('battingStatLines', 'gameId', game.id),
    pit: CT.store.where('pitchingAppearances', 'gameId', game.id),
    fld: CT.store.where('fieldingStatLines', 'gameId', game.id),
  };
}

function vsLabel(game) {
  return (game.homeAway === 'away' ? '@ ' : 'vs ') + (game.opponent || 'TBD');
}

// tone keys map onto lib/theme quads (ok|warn|danger|neutral), never raw CSS.
function resultTone(game) {
  if (game.scoreFor == null || game.scoreAgainst == null) return 'neutral';
  if (game.scoreFor > game.scoreAgainst) return 'ok';
  if (game.scoreFor < game.scoreAgainst) return 'danger';
  return 'warn';
}

function resultLabel(game) {
  if (game.scoreFor == null || game.scoreAgainst == null) return 'Scheduled';
  const tag = game.scoreFor > game.scoreAgainst ? 'W' : (game.scoreFor < game.scoreAgainst ? 'L' : 'T');
  return tag + ' ' + game.scoreFor + '–' + game.scoreAgainst; // en dash, per web parity
}

function gamesSorted() {
  return CT.store.all('games').slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1;
  });
}

// ---------------------------------------------------------------------------
// Finalize-then-version (views/games.js finalizeGame) — idempotent per outing
// via sourceRef {kind:'box', id:<appearanceId>}. Kept here (not the screen) so
// the idempotency rule is unit-testable without mounting a component.
// ---------------------------------------------------------------------------
function finalizeGame(game) {
  const apps = gameLines(game).pit;
  let logged = 0;
  apps.forEach(function (a) {
    if (a.outs <= 0 && a.pitches <= 0) return; // nothing to log
    const already = CT.store.byPlayer('workloadLogs', a.playerId).some(function (w) {
      return w.sourceRef && w.sourceRef.kind === 'box' && w.sourceRef.id === a.id;
    });
    if (already) return; // never double-count a finalized outing
    CT.store.append('workloadLogs', {
      playerId: a.playerId, date: game.date, type: 'game',
      pitches: a.pitches, outs: a.outs,
      sourceRef: { kind: 'box', id: a.id },
      notes: 'Game ' + vsLabel(game),
    });
    logged++;
  });
  CT.store.update('games', game.id, { final: true });
  return logged;
}

function reopenGame(game) {
  const nextV = (game.boxVersion || 1) + 1;
  CT.store.update('games', game.id, { final: false, boxVersion: nextV });
  return nextV;
}

function deleteGameCascade(game) {
  gameLines(game).bat.forEach(function (l) { CT.store.remove('battingStatLines', l.id); });
  gameLines(game).pit.forEach(function (l) { CT.store.remove('pitchingAppearances', l.id); });
  gameLines(game).fld.forEach(function (l) { CT.store.remove('fieldingStatLines', l.id); });
  CT.store.remove('games', game.id);
}

// Per-pitcher Pitch Smart status strip on a box score (views/games.js pitchSmartStrip).
function pitchSmartStripFor(game) {
  const seen = {};
  return gameLines(game).pit
    .map(function (l) { return l.playerId; })
    .filter(function (pid) { if (seen[pid]) return false; seen[pid] = true; return true; })
    .map(function (pid) {
      const p = CT.store.getPlayer(pid);
      if (!p) return null;
      const v = CT.pitchsmart.evaluate(p, CT.store.byPlayer('workloadLogs', p.id));
      let label;
      if (v.status === 'red') label = v.daysUntilEligible > 0 ? 'Resting (' + v.daysUntilEligible + 'd)' : 'Not cleared';
      else if (v.status === 'yellow') label = 'Caution · ' + v.remainingToday + ' left today';
      else label = 'Cleared · ' + v.remainingToday + ' left today';
      return { playerId: pid, playerName: p.name, status: v.status, label: label };
    })
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Season / Team stats (views/season.js) — every rate recomputed from RAW
// counters (never averaged per-game).
// ---------------------------------------------------------------------------
function seasonsSorted() {
  return CT.store.all('seasons').slice().sort(function (a, b) {
    return (a.startDate || '') < (b.startDate || '') ? 1 : -1; // newest first
  });
}

function isYouth(players, scope, seasonId) {
  const season = CT.store.getById('seasons', seasonId);
  if (scope === 'season' && season && season.level) return season.level === 'youth';
  if (!players.length) return true;
  return players.filter(function (p) { return p.level === 'youth'; }).length >= players.length / 2;
}

function scopeGames(scope, seasonId) {
  const all = CT.store.all('games');
  if (scope === 'career') return all;
  return all.filter(function (g) { return g.seasonId === seasonId; });
}

function teamRecord(games) {
  const r = { w: 0, l: 0, t: 0, rf: 0, ra: 0 };
  games.forEach(function (g) {
    const f = Number(g.scoreFor) || 0, a = Number(g.scoreAgainst) || 0;
    r.rf += f; r.ra += a;
    if (f > a) r.w++; else if (f < a) r.l++; else r.t++;
  });
  return r;
}

// Signed run differential with a real minus sign (U+2212), per design system.
function diffLabel(rec) {
  const diff = rec.rf - rec.ra;
  return (diff > 0 ? '+' : (diff < 0 ? '−' : '')) + Math.abs(diff);
}

function recordLabel(rec) {
  return rec.w + '-' + rec.l + (rec.t ? '-' + rec.t : '');
}

// Per-player derived rows (rates recomputed from RAW counters, in-scope games only).
function buildSeasonRows(players, gameIds) {
  const inScope = function (l) { return !!gameIds[l.gameId]; };
  return players.map(function (p) {
    const bl = CT.store.byPlayer('battingStatLines', p.id).filter(inScope);
    const pl = CT.store.byPlayer('pitchingAppearances', p.id).filter(inScope);
    const fl = CT.store.byPlayer('fieldingStatLines', p.id).filter(inScope);
    return {
      player: p,
      bat: CT.stats.battingFromLines(bl), hasBat: bl.length > 0,
      pit: pl.length ? CT.stats.pitchingFromApps(pl, CT.model.inningsPerGame(p.level)) : null,
      fld: fl.length ? CT.stats.fieldingFromLines(fl) : null,
    };
  });
}

function gameIdSet(games) {
  const ids = {};
  games.forEach(function (g) { ids[g.id] = true; });
  return ids;
}

// Team totals across in-scope games (season.js teamBat/teamPit).
function teamTotals(players, gameIds) {
  const allBat = [], allPit = [];
  players.forEach(function (p) {
    CT.store.byPlayer('battingStatLines', p.id).forEach(function (l) { if (gameIds[l.gameId]) allBat.push(l); });
    CT.store.byPlayer('pitchingAppearances', p.id).forEach(function (a) { if (gameIds[a.gameId]) allPit.push(a); });
  });
  return {
    bat: CT.stats.battingFromLines(allBat),
    pit: allPit.length ? CT.stats.derivePitching(CT.stats.sumPitching(allPit), 6) : null, // ipg irrelevant for Strike%/FPS%
  };
}

// Qualifier split: rows at/above minVal vs below (flagged, never dropped).
function applyQualifier(rows, valueOf, minVal) {
  const qualified = [], below = [];
  rows.forEach(function (r) {
    if (valueOf(r) >= minVal) qualified.push(r); else below.push(r);
  });
  return { qualified: qualified, below: below };
}

module.exports = {
  defaultIpg: defaultIpg,
  gameIpg: gameIpg,
  gameLines: gameLines,
  vsLabel: vsLabel,
  resultTone: resultTone,
  resultLabel: resultLabel,
  gamesSorted: gamesSorted,
  finalizeGame: finalizeGame,
  reopenGame: reopenGame,
  deleteGameCascade: deleteGameCascade,
  pitchSmartStripFor: pitchSmartStripFor,
  seasonsSorted: seasonsSorted,
  isYouth: isYouth,
  scopeGames: scopeGames,
  teamRecord: teamRecord,
  diffLabel: diffLabel,
  recordLabel: recordLabel,
  buildSeasonRows: buildSeasonRows,
  gameIdSet: gameIdSet,
  teamTotals: teamTotals,
  applyQualifier: applyQualifier,
};
