/* game/[id] — box score detail (web views/games.js renderDetail parity).
   RAW counters only; every rate (1B/AVG/OBP/OPS, ERA/WHIP/K9/BB9/Strike%/
   FPS%, Field%) is DERIVED on read via CT.stats — never stored. A game is a
   DRAFT until "Finalize", which commits one append-only WorkloadLog per
   pitching appearance (idempotent per outing via sourceRef); "Reopen (new
   version)" bumps boxVersion so corrections don't re-count workload already
   logged to Pitch Smart. */
import { router, useLocalSearchParams } from 'expo-router';
import { ClipboardList, Lock, Pencil, Plus, RotateCcw, SearchX, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BattingLineSheet, FieldingLineSheet, PitchingLineSheet } from '@/components/GameLineSheets';
import { Card, EmptyState, PillBadge } from '@/components/kit';
import { ConfirmSheet } from '@/components/Sheet';
import { StatColumn, StatTable } from '@/components/StatTable';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import dG from '@/lib/derive-games';
import * as haptics from '@/lib/haptics';
import { useStore } from '@/lib/useStore';
import { color, font, radius, space, type } from '@/lib/theme';

const RESULT_TONE: Record<string, 'ok' | 'danger' | 'warn' | 'neutral'> = {
  ok: 'ok',
  danger: 'danger',
  warn: 'warn',
  neutral: 'neutral',
};
const DECISION_TONE: Record<string, 'ok' | 'danger' | 'neutral'> = { W: 'ok', L: 'danger', BS: 'danger', S: 'neutral', H: 'neutral' };

function playerName(id: string) {
  const p = CT.store.getPlayer(id);
  return p ? p.name : '— unknown —';
}
function playerLevel(id: string) {
  const p = CT.store.getPlayer(id);
  return (p && p.level) || 'youth';
}

export default function GameDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const game = useStore((ct) => ct.store.getById('games', id));

  const [editLine, setEditLine] = useState<{ kind: 'bat' | 'pit' | 'fld'; row: any | null } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!game) {
    return (
      <View style={{ padding: space.x4 }}>
        <EmptyState icon={SearchX} title="Game not found" msg="That game no longer exists." />
        <Pressable onPress={() => router.push('/(tabs)/season')} style={{ marginTop: space.x3, alignItems: 'center' }}>
          <Text style={[type.h4, { color: color.accent.text }]}>All games</Text>
        </Pressable>
      </View>
    );
  }

  const final = !!game.final;
  const ls = dG.gameLines(game);

  // Team-total "rows" are pre-summed counters objects (CT.stats.sum*), which
  // share the exact field names of a raw stat line — so every cell function
  // below (direct field reads AND CT.stats.*FromLines([row])) works
  // identically whether `row` is one real line or the team aggregate.
  // Pitching's rate columns need the row's own ipg (game-level for the team
  // total, the pitcher's level for a real appearance) — the `__team` marker
  // distinguishes the two without a second set of columns.
  const batDerived = (l: any) => CT.stats.battingFromLines([l]);
  const pitDerived = (l: any) =>
    l.__team ? CT.stats.derivePitching(l, dG.gameIpg(game)) : CT.stats.pitchingFromApps([l], CT.model.inningsPerGame(playerLevel(l.playerId)));
  const fldDerived = (l: any) => CT.stats.fieldingFromLines([l]);

  const batColumns: StatColumn<any>[] = [
    { key: 'name', label: 'Batter', align: 'left', cell: (l) => (l.__team ? 'Team' : playerName(l.playerId)) },
    { key: 'pa', label: 'PA', cell: (l) => batDerived(l).pa },
    { key: 'ab', label: 'AB', cell: (l) => l.ab },
    { key: 'h', label: 'H', cell: (l) => l.h },
    { key: 'singles', label: '1B', cell: (l) => batDerived(l).singles },
    { key: 'b2', label: '2B', cell: (l) => l.b2 },
    { key: 'b3', label: '3B', cell: (l) => l.b3 },
    { key: 'hr', label: 'HR', cell: (l) => l.hr },
    { key: 'bb', label: 'BB', cell: (l) => l.bb },
    { key: 'so', label: 'SO', cell: (l) => l.so },
    { key: 'r', label: 'R', cell: (l) => l.r },
    { key: 'rbi', label: 'RBI', cell: (l) => l.rbi },
    { key: 'avg', label: 'AVG', cell: (l) => CT.stats.fmtRate(batDerived(l).avg) },
    { key: 'ops', label: 'OPS', cell: (l) => CT.stats.fmtRate(batDerived(l).ops) },
  ];
  const batTeamRow = ls.bat.length ? { ...CT.stats.sumBatting(ls.bat), __team: true } : null;

  const pitColumns: StatColumn<any>[] = [
    {
      key: 'name',
      label: 'Pitcher',
      align: 'left',
      width: 150,
      cell: (l) => {
        if (l.__team) return 'Team';
        const dec = game.decisions?.[l.id];
        return dec ? `${playerName(l.playerId)} (${dec})` : playerName(l.playerId);
      },
    },
    { key: 'ip', label: 'IP', cell: (l) => pitDerived(l).ipDisplay },
    { key: 'h', label: 'H', cell: (l) => l.h },
    { key: 'r', label: 'R', cell: (l) => l.r },
    { key: 'er', label: 'ER', cell: (l) => l.er },
    { key: 'bb', label: 'BB', cell: (l) => l.bb },
    { key: 'so', label: 'SO', cell: (l) => l.so },
    { key: 'hr', label: 'HR', cell: (l) => l.hr },
    { key: 'p', label: 'P', cell: (l) => l.pitches },
    { key: 'era', label: 'ERA', cell: (l) => CT.stats.fmt2(pitDerived(l).era) },
    { key: 'whip', label: 'WHIP', cell: (l) => CT.stats.fmt2(pitDerived(l).whip) },
    { key: 'strikePct', label: 'K%', cell: (l) => CT.stats.fmtPct(pitDerived(l).strikePct, 0) },
    { key: 'fpsPct', label: 'FPS%', cell: (l) => CT.stats.fmtPct(pitDerived(l).fpsPct, 0) },
  ];
  const pitTeamRow = ls.pit.length ? { ...CT.stats.sumPitching(ls.pit), __team: true } : null;

  const fldColumns: StatColumn<any>[] = [
    { key: 'name', label: 'Fielder', align: 'left', cell: (l) => (l.__team ? 'Team' : playerName(l.playerId)) },
    { key: 'pos', label: 'Pos', align: 'left', width: 70, cell: (l) => (l.__team ? '—' : l.position || '—') },
    { key: 'po', label: 'PO', cell: (l) => l.po },
    { key: 'a', label: 'A', cell: (l) => l.a },
    { key: 'e', label: 'E', cell: (l) => l.e },
    { key: 'pct', label: 'Field%', cell: (l) => CT.stats.fmtRate(fldDerived(l).fieldingPct) },
  ];
  const fldTeamRow = ls.fld.length ? { ...CT.stats.sumFielding(ls.fld), __team: true } : null;

  const psStrip = dG.pitchSmartStripFor(game);

  const onFinalize = () => {
    const logged = dG.finalizeGame(game);
    haptics.impactMedium();
    toast.show(logged ? `Finalized — logged ${logged} outing${logged === 1 ? '' : 's'} to Pitch Smart` : 'Game finalized');
  };
  const onReopen = () => {
    const v = dG.reopenGame(game);
    haptics.selection();
    toast.show(`Reopened as v${v} — already-logged workload is locked`);
  };
  const onDelete = () => {
    dG.deleteGameCascade(game);
    setConfirmDelete(false);
    haptics.error();
    toast.show('Game deleted');
    router.push('/(tabs)/season');
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Card style={{ gap: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2, flexWrap: 'wrap' }}>
          <PillBadge label={dG.resultLabel(game)} tone={RESULT_TONE[dG.resultTone(game)]} />
          <PillBadge label={`${final ? 'Final' : 'Draft'} · v${game.boxVersion || 1}`} tone={final ? 'accent' : 'warn'} />
        </View>
        <Text style={[type.h3, { color: color.ink.hi, marginTop: space.x2 }]}>{dG.vsLabel(game)}</Text>
        <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
          {CT.formatDate(game.date)} · {game.homeAway === 'away' ? 'Away' : 'Home'} · {dG.gameIpg(game)} inn/game
        </Text>
        <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
          {ls.bat.length} batters · {ls.pit.length} pitchers · {ls.fld.length} fielders
        </Text>
        {game.notes ? <Text style={[type.sm, { color: color.ink.body, marginTop: space.x2 }]}>{game.notes}</Text> : null}
        <View style={{ flexDirection: 'row', gap: space.x2, marginTop: space.x3, flexWrap: 'wrap' }}>
          {final ? (
            <Pressable onPress={onReopen} style={styles.actionBtn} accessibilityRole="button">
              <RotateCcw size={14} color={color.ink.body} strokeWidth={1.75} />
              <Text style={[type.label, { color: color.ink.body }]}>Reopen (new version)</Text>
            </Pressable>
          ) : (
            <Pressable onPress={onFinalize} style={styles.primaryBtn} accessibilityRole="button">
              <Lock size={14} color="#FFFFFF" strokeWidth={1.75} />
              <Text style={[type.label, { color: '#FFFFFF', fontFamily: font.sansSemiBold }]}>Finalize game</Text>
            </Pressable>
          )}
          <Pressable onPress={() => router.push({ pathname: '/game-form', params: { id: game.id } })} style={styles.actionBtn} accessibilityRole="button">
            <Pencil size={14} color={color.ink.body} strokeWidth={1.75} />
            <Text style={[type.label, { color: color.ink.body }]}>Edit game</Text>
          </Pressable>
          <Pressable onPress={() => setConfirmDelete(true)} style={styles.dangerBtn} accessibilityRole="button">
            <Trash2 size={14} color={color.danger.text} strokeWidth={1.75} />
            <Text style={[type.label, { color: color.danger.text }]}>Delete</Text>
          </Pressable>
        </View>
        <Text style={[type.label, { fontSize: 11, color: color.ink.muted, marginTop: space.x3 }]}>
          {final
            ? 'Locked. Reopen to correct — workload already logged for Pitch Smart stays put (never re-counted).'
            : 'Enter raw counters, then Finalize to commit pitching workload to Pitch Smart.'}
        </Text>
      </Card>

      <Section
        title="Batting"
        onAdd={final ? undefined : () => setEditLine({ kind: 'bat', row: null })}
        addLabel="Batter">
        {ls.bat.length ? (
          <StatTable
            columns={batColumns}
            rows={ls.bat}
            teamRow={batTeamRow}
            rowKey={(l) => l.id}
            onRowPress={final ? undefined : (l) => setEditLine({ kind: 'bat', row: l })}
          />
        ) : (
          <EmptyState icon={ClipboardList} title="No batting lines yet" msg="Add a batter to start the box score." />
        )}
      </Section>

      <Section
        title="Pitching"
        onAdd={final ? undefined : () => setEditLine({ kind: 'pit', row: null })}
        addLabel="Outing">
        {ls.pit.length ? (
          <>
            <StatTable
              columns={pitColumns}
              rows={ls.pit}
              teamRow={pitTeamRow}
              rowKey={(l) => l.id}
              onRowPress={final ? undefined : (l) => setEditLine({ kind: 'pit', row: l })}
            />
            {psStrip.length ? (
              <View style={{ marginTop: space.x3, gap: space.x2 }}>
                {psStrip.map((s: any) => (
                  <View key={s.playerId} style={styles.psRow}>
                    <View
                      style={[
                        styles.psDot,
                        { backgroundColor: s.status === 'red' ? color.danger.fill : s.status === 'yellow' ? color.warn.fill : color.ok.fill },
                      ]}
                    />
                    <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{s.playerName}</Text>
                    <Text style={[type.label, { color: color.ink.secondary }]}>{s.label}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <EmptyState icon={ClipboardList} title="No pitching outings yet" msg="Add an outing — finalize logs it to Pitch Smart." />
        )}
      </Section>

      <Section
        title="Fielding"
        onAdd={final ? undefined : () => setEditLine({ kind: 'fld', row: null })}
        addLabel="Fielder">
        {ls.fld.length ? (
          <StatTable
            columns={fldColumns}
            rows={ls.fld}
            teamRow={fldTeamRow}
            rowKey={(l) => l.id}
            onRowPress={final ? undefined : (l) => setEditLine({ kind: 'fld', row: l })}
          />
        ) : (
          <EmptyState icon={ClipboardList} title="No fielding lines yet" msg="Add PO / A / E for a fielder." />
        )}
      </Section>

      <View style={{ height: space.x8 }} />

      {editLine?.kind === 'bat' ? (
        <BattingLineSheet visible onClose={() => setEditLine(null)} game={game} existing={editLine.row} />
      ) : null}
      {editLine?.kind === 'pit' ? (
        <PitchingLineSheet visible onClose={() => setEditLine(null)} game={game} existing={editLine.row} />
      ) : null}
      {editLine?.kind === 'fld' ? (
        <FieldingLineSheet visible onClose={() => setEditLine(null)} game={game} existing={editLine.row} />
      ) : null}

      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete game"
        confirmLabel="Delete"
        onConfirm={onDelete}>
        <Text style={[type.body, { color: color.ink.body }]}>
          Delete {dG.vsLabel(game)} and all of its batting, pitching and fielding lines? Workload already logged for Pitch
          Smart is kept. This cannot be undone.
        </Text>
      </ConfirmSheet>
    </ScrollView>
  );
}

function Section({
  title,
  onAdd,
  addLabel,
  children,
}: {
  title: string;
  onAdd?: () => void;
  addLabel: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[type.h4, { color: color.ink.hi }]}>{title}</Text>
        {onAdd ? (
          <Pressable onPress={onAdd} style={styles.addBtn} accessibilityRole="button" accessibilityLabel={`Add ${addLabel}`}>
            <Plus size={14} color="#FFFFFF" strokeWidth={2} />
            <Text style={[type.label, { color: '#FFFFFF', fontFamily: font.sansSemiBold }]}>{addLabel}</Text>
          </Pressable>
        ) : (
          <PillBadge label="Locked" tone="neutral" />
        )}
      </View>
      <View style={{ marginTop: space.x3 }}>{children}</View>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.accent.text,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.surface.chip,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.danger.soft,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.accent.text,
  },
  psRow: { flexDirection: 'row', alignItems: 'center', gap: space.x2 },
  psDot: { width: 8, height: 8, borderRadius: 4 },
});
