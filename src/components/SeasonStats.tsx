/* SeasonStats — Team & Season Stats leaderboards (web views/season.js
   parity, embedded under the Season tab's "Season Stats" segment). Every
   rate is recomputed from RAW counters via CT.stats — never averaged
   per-game. Season vs Career scope, Min PA / Min IP qualifiers (below-
   qualifier rows are flagged, never silently dropped), and a youth note
   leading with process rates (OBP/BB%/K%/QAB%/Strike%) over AVG/RBI. */
import { BarChart3 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, Chip, EmptyState, Eyebrow, Field, StatTile } from '@/components/kit';
import { StatColumn, StatTable } from '@/components/StatTable';
import CT from '@/core';
import dG from '@/lib/derive-games';
import { useStore } from '@/lib/useStore';
import { color, font, radius, space, type } from '@/lib/theme';

type Row = { player: any; bat: any; hasBat: boolean; pit: any | null; fld: any | null };

export function SeasonStats() {
  const { players, seasons } = useStore(() => ({
    players: CT.store.getPlayers(),
    seasons: dG.seasonsSorted(),
  }));

  const [scope, setScope] = useState<'season' | 'career'>(seasons.length ? 'season' : 'career');
  const [seasonId, setSeasonId] = useState<string | null>(seasons[0]?.id ?? null);
  const [minPA, setMinPA] = useState('1');
  const [minIP, setMinIP] = useState('1');
  const [showBelow, setShowBelow] = useState(false);

  if (!players.length) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No players yet"
        msg="Add players and log games to see team and season stats."
      />
    );
  }

  const effectiveScope = seasons.length ? scope : 'career';
  const games = dG.scopeGames(effectiveScope, seasonId);
  const youth = dG.isYouth(players, effectiveScope, seasonId);

  if (!games.length) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No games in scope"
        msg={
          effectiveScope === 'season'
            ? 'No games logged for this season yet. Try Career, or log games in Games.'
            : 'No games logged yet. Add games to see team and season stats.'
        }
      />
    );
  }

  const gameIds = dG.gameIdSet(games);
  const rows: Row[] = dG.buildSeasonRows(players, gameIds);
  const rec = dG.teamRecord(games);
  const totals = dG.teamTotals(players, gameIds);

  const batRows = rows.filter((r) => r.hasBat && r.bat.pa > 0);
  const batQ = dG.applyQualifier(batRows, (r: Row) => r.bat.pa, Number(minPA) || 0);
  const batShown = showBelow ? batRows : batQ.qualified;

  const pitRows = rows.filter((r) => r.pit && r.pit.outs > 0);
  const minOuts = (Number(minIP) || 0) * 3;
  const pitQ = dG.applyQualifier(pitRows, (r: Row) => r.pit.outs, minOuts);
  const pitShown = showBelow ? pitRows : pitQ.qualified;

  const fldRows = rows.filter((r) => r.fld && r.fld.chances > 0);

  const batColumns: StatColumn<Row>[] = youth
    ? [
        { key: 'name', label: 'Player', align: 'left', width: 140, cell: (r) => r.player.name },
        { key: 'pa', label: 'PA', cell: (r) => r.bat.pa },
        { key: 'obp', label: 'OBP', cell: (r) => CT.stats.fmtRate(r.bat.obp) },
        { key: 'bbPct', label: 'BB%', cell: (r) => CT.stats.fmtPct(r.bat.bbPct, 1) },
        { key: 'kPct', label: 'K%', cell: (r) => CT.stats.fmtPct(r.bat.kPct, 1) },
        { key: 'qabPct', label: 'QAB%', cell: (r) => CT.stats.fmtPct(r.bat.qabPct, 1) },
        { key: 'ops', label: 'OPS', cell: (r) => CT.stats.fmtRate(r.bat.ops) },
        { key: 'avg', label: 'AVG', cell: (r) => CT.stats.fmtRate(r.bat.avg) },
        { key: 'rbi', label: 'RBI', cell: (r) => r.bat.rbi },
      ]
    : [
        { key: 'name', label: 'Player', align: 'left', width: 140, cell: (r) => r.player.name },
        { key: 'avg', label: 'AVG', cell: (r) => CT.stats.fmtRate(r.bat.avg) },
        { key: 'pa', label: 'PA', cell: (r) => r.bat.pa },
        { key: 'obp', label: 'OBP', cell: (r) => CT.stats.fmtRate(r.bat.obp) },
        { key: 'slg', label: 'SLG', cell: (r) => CT.stats.fmtRate(r.bat.slg) },
        { key: 'ops', label: 'OPS', cell: (r) => CT.stats.fmtRate(r.bat.ops) },
        { key: 'bbPct', label: 'BB%', cell: (r) => CT.stats.fmtPct(r.bat.bbPct, 1) },
        { key: 'kPct', label: 'K%', cell: (r) => CT.stats.fmtPct(r.bat.kPct, 1) },
        { key: 'rbi', label: 'RBI', cell: (r) => r.bat.rbi },
      ];

  const pitColumns: StatColumn<Row>[] = [
    { key: 'name', label: 'Player', align: 'left', width: 140, cell: (r) => r.player.name },
    { key: 'ip', label: 'IP', cell: (r) => (r.pit ? r.pit.ipDisplay : '—') },
    { key: 'era', label: 'ERA', cell: (r) => CT.stats.fmt2(r.pit?.era) },
    { key: 'whip', label: 'WHIP', cell: (r) => CT.stats.fmt2(r.pit?.whip) },
    { key: 'strikePct', label: 'Strike%', cell: (r) => CT.stats.fmtPct(r.pit?.strikePct, 0) },
    { key: 'fpsPct', label: 'FPS%', cell: (r) => CT.stats.fmtPct(r.pit?.fpsPct, 0) },
    { key: 'k9', label: 'K/9', cell: (r) => CT.stats.fmt1(r.pit?.k9) },
    { key: 'bb9', label: 'BB/9', cell: (r) => CT.stats.fmt1(r.pit?.bb9) },
    { key: 'so', label: 'SO', cell: (r) => r.pit?.so ?? 0 },
    { key: 'bb', label: 'BB', cell: (r) => r.pit?.bb ?? 0 },
  ];

  const fldColumns: StatColumn<Row>[] = [
    { key: 'name', label: 'Player', align: 'left', width: 140, cell: (r) => r.player.name },
    { key: 'pct', label: 'Field%', cell: (r) => CT.stats.fmtRate(r.fld?.fieldingPct) },
    { key: 'tc', label: 'TC', cell: (r) => r.fld?.chances ?? 0 },
    { key: 'po', label: 'PO', cell: (r) => r.fld?.po ?? 0 },
    { key: 'a', label: 'A', cell: (r) => r.fld?.a ?? 0 },
    { key: 'e', label: 'E', cell: (r) => r.fld?.e ?? 0 },
  ];

  const maxObp = Math.max(0.01, ...batRows.map((r) => r.bat.obp || 0));

  return (
    <View style={{ gap: space.x3 }}>
      <View style={styles.filters}>
        <View style={styles.seg}>
          <Chip label="Season" compact active={effectiveScope === 'season'} disabled={!seasons.length} onPress={() => setScope('season')} />
          <Chip label="Career" compact active={effectiveScope === 'career'} onPress={() => setScope('career')} />
        </View>
        {effectiveScope === 'season' && seasons.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2 }}>
            {seasons.map((s: any) => (
              <Chip key={s.id} label={s.name || s.year || s.id} compact active={seasonId === s.id} onPress={() => setSeasonId(s.id)} />
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.x3 }}>
          <View style={{ flex: 1 }}>
            <Field label="Min PA" value={minPA} onChangeText={setMinPA} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Min IP" value={minIP} onChangeText={setMinIP} keyboardType="decimal-pad" />
          </View>
        </View>
        <Chip label={showBelow ? 'Showing below qualifier' : 'Show below qualifier'} compact active={showBelow} onPress={() => setShowBelow((v) => !v)} />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x3 }}>
        <StatTile label={`Record (${games.length} G)`} value={dG.recordLabel(rec)} />
        <StatTile label="Run differential" value={dG.diffLabel(rec)} />
        <StatTile label="Team OBP" value={CT.stats.fmtRate(totals.bat.obp)} />
        <StatTile label="Team Strike%" value={totals.pit ? CT.stats.fmtPct(totals.pit.strikePct, 0) : '—'} />
      </View>

      {youth ? (
        <Card style={{ backgroundColor: color.accent.soft, borderColor: color.accent.soft }}>
          <Text style={[type.sm, { color: color.ink.body }]}>
            <Text style={{ fontFamily: font.sansSemiBold, color: color.accent.text }}>Youth development view. </Text>
            On-base, walk, strikeout, quality-at-bat and strike rates are the high-signal process numbers — read them as
            trends, not pass/fail. AVG and RBI are noisy at this level and de-emphasized.
          </Text>
        </Card>
      ) : null}

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[type.h4, { color: color.ink.hi }]}>Batting</Text>
          <Text style={[type.label, { color: color.ink.muted }]}>
            {batQ.qualified.length} qualified (≥{Number(minPA) || 0} PA){batQ.below.length ? ` · ${batQ.below.length} below` : ''}
          </Text>
        </View>
        <View style={{ marginTop: space.x3 }}>
          {batShown.length ? (
            <StatTable columns={batColumns} rows={batShown} rowKey={(r) => r.player.id} />
          ) : (
            <Text style={[type.sm, { color: color.ink.secondary }]}>No batters meet the qualifier. Lower Min PA or show below qualifier.</Text>
          )}
        </View>
      </Card>

      {pitRows.length ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[type.h4, { color: color.ink.hi }]}>Pitching</Text>
            <Text style={[type.label, { color: color.ink.muted }]}>
              {pitQ.qualified.length} qualified (≥{Number(minIP) || 0} IP){pitQ.below.length ? ` · ${pitQ.below.length} below` : ''}
            </Text>
          </View>
          <View style={{ marginTop: space.x3 }}>
            {pitShown.length ? (
              <StatTable columns={pitColumns} rows={pitShown} rowKey={(r) => r.player.id} />
            ) : (
              <Text style={[type.sm, { color: color.ink.secondary }]}>No pitchers meet the qualifier. Lower Min IP or show below qualifier.</Text>
            )}
          </View>
        </Card>
      ) : null}

      {fldRows.length ? (
        <Card>
          <Text style={[type.h4, { color: color.ink.hi }]}>Fielding</Text>
          <Text style={[type.label, { color: color.ink.muted, marginTop: 2 }]}>Field% is a reliability measure, not a ranking</Text>
          <View style={{ marginTop: space.x3 }}>
            <StatTable columns={fldColumns} rows={fldRows} rowKey={(r) => r.player.id} />
          </View>
        </Card>
      ) : null}

      {batRows.length ? (
        <Card>
          <Eyebrow>On-base profile</Eyebrow>
          <Text style={[type.label, { color: color.ink.muted, marginTop: 2, marginBottom: space.x3 }]}>
            OBP by player — process snapshot, roster order (not a ranking)
          </Text>
          <View style={{ gap: space.x2 }}>
            {batRows.map((r) => {
              const pct = Math.max(0, Math.min(100, ((r.bat.obp || 0) / maxObp) * 100));
              return (
                <View key={r.player.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                    <Text style={[type.label, { color: color.ink.body, fontFamily: font.sansMedium }]} numberOfLines={1}>
                      {r.player.name}
                    </Text>
                    <Text style={[type.data, { color: color.ink.hi }]}>{CT.stats.fmtRate(r.bat.obp)}</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: space.x3 },
  seg: { flexDirection: 'row', gap: space.x2 },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: color.track, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: color.accent.brand },
});
