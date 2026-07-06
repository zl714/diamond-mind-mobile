/* player/[id] — Player Profile push screen (web views/player.js parity).
   Airy top → dense bottom: HERO card (status seam, initials watermark, name +
   chips, 20-80 grade badge + dev-trend chip, DiamondRing 88 on the overall
   tool percentile) → arm strip → training-program card → TOOL rows (flat
   DiamondMeter capsules, tap → trend chart w/ dashed age-band median) →
   metric trends by group → fielding reliability → player-scoped activity feed
   → danger zone (cascade delete w/ inventory + per-player export escape hatch
   + 10-minute undo via stashTrash/restoreTrash). */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  Pencil,
  Star,
  Trash2,
  TrendingUp,
  UserRound,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DiamondMeter } from '@/components/DiamondMeter';
import { DiamondRing } from '@/components/DiamondRing';
import { LineChart } from '@/components/LineChart';
import { Avatar, Btn, Card, Chip, EmptyState, Eyebrow, FeedDay, FeedRow, Num, PillBadge } from '@/components/kit';
import { ConfirmSheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import derive from '@/lib/derive';
import * as haptics from '@/lib/haptics';
import * as io from '@/lib/io-native';
import { useStore, CT } from '@/lib/useStore';
import { color, font, radius, space, touch, type } from '@/lib/theme';

const SEAM: Record<string, string> = {
  red: color.danger.fill,
  yellow: color.warn.fill,
  green: color.ok.fill,
  neutral: color.border.strong,
};

const TREND_GROUPS = [
  { key: 'hitting', label: 'Hitting' },
  { key: 'pitching', label: 'Pitching' },
  { key: 'throwing', label: 'Throwing' },
  { key: 'athleticism', label: 'Athleticism' },
];

// Cascade inventory labels, in the order a coach thinks in (web parity).
const DELETE_INV: [string, string][] = [
  ['assessmentSessions', 'Assessments'],
  ['metricReadings', 'Metric readings'],
  ['sessionLogs', 'Lessons & sessions'],
  ['workloadLogs', 'Workload logs'],
  ['dailyCheckIns', 'Check-ins'],
  ['anthroReadings', 'Growth readings'],
  ['programAssignments', 'Program assignments'],
  ['programs', 'Generated programs'],
  ['battingStatLines', 'Batting lines'],
  ['pitchingAppearances', 'Pitching outings'],
  ['fieldingStatLines', 'Fielding lines'],
];

function MetricTrend({ playerId, metricKey, band }: { playerId: string; metricKey: string; band: string | null }) {
  const m = CT.model.metric(metricKey);
  const readings = derive.metricReadings(playerId, metricKey);
  if (!readings.length || !m) return null;
  const bench = band ? CT.benchmarks.get(band, metricKey) : null;
  const best = derive.bestOf(readings, m.lowerBetter);
  return (
    <View style={{ marginTop: space.x2 }}>
      <View style={{ flexDirection: 'row', gap: space.x4, marginBottom: space.x2 }}>
        <View>
          <Eyebrow>Latest</Eyebrow>
          <Num style={{ ...type.h4, color: color.ink.hi }}>{`${derive.round1(readings[readings.length - 1].value)}${m.unit ? ` ${m.unit}` : ''}`}</Num>
        </View>
        <View>
          <Eyebrow>Personal best</Eyebrow>
          <Num style={{ ...type.h4, color: color.ink.hi }}>{`${derive.round1(best)}${m.unit ? ` ${m.unit}` : ''}`}</Num>
        </View>
        <View>
          <Eyebrow>Samples</Eyebrow>
          <Num style={{ ...type.h4, color: color.ink.hi }}>{readings.length}</Num>
        </View>
      </View>
      <LineChart
        data={readings.map((r: any) => ({ label: CT.formatDate(r.date), value: r.value }))}
        median={bench && bench.p50 != null ? bench.p50 : null}
        unit={m.unit}
      />
    </View>
  );
}

export default function PlayerProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [expandedTool, setExpandedTool] = useState<string | null>(null);
  const [trendGroup, setTrendGroup] = useState('hitting');
  const [expandedMetric, setExpandedMetric] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const d = useStore((ct) => {
    const player = ct.store.getPlayer(id);
    if (!player) return { player: null } as any;
    const band = ct.model.bandFor(player);
    const tools = derive.buildTools(player, band);
    const grade = derive.gradeFromTools(tools);
    return {
      player,
      band,
      tools,
      grade,
      dev: derive.devDelta(player),
      clearance: derive.clearance(player),
      age: ct.model.ageFromBirthdate(player.birthdate),
      anthro: derive.latestAnthro(player.id),
      assigns: ct.store
        .byPlayer('programAssignments', player.id)
        .filter((a: any) => a.status !== 'completed'),
      fielding: ct.store.byPlayer('fieldingStatLines', player.id),
      events: derive.buildPlayerEvents(player),
      snapshot: ct.store.playerSnapshot(player.id),
    } as any;
  });

  if (!d.player) {
    return (
      <EmptyState
        icon={UserRound}
        title="Player not found"
        msg="This player may have been deleted."
        actionLabel="Back to roster"
        onAction={() => router.back()}
      />
    );
  }

  const p = d.player;
  const cl = d.clearance;
  const chips = [
    (p.positions || []).join(', ') || '—',
    `${d.band || '—'}${d.age != null ? ` · ${d.age} yrs` : ''}`,
    `B/T ${p.bats || '?'}/${p.throws || '?'}`,
  ];
  if (p.jersey) chips.push(`#${p.jersey}`);

  const groupMetrics = CT.model.metricsByGroup(trendGroup).filter(
    (m: any) => derive.metricReadings(p.id, m.key).length > 0,
  );

  const fieldStats = d.fielding.length ? CT.stats.fieldingFromLines(d.fielding) : null;

  const onDelete = () => {
    const snap = CT.store.deletePlayerCascade(p.id);
    CT.store.stashTrash(snap);
    setConfirmDelete(false);
    haptics.error();
    router.back();
    toast.show(`${p.name} deleted`, {
      label: 'UNDO',
      duration: 8000,
      onPress: () => {
        const restored = CT.store.restoreTrash();
        if (restored) {
          toast.show(`Restored ${restored.name}`);
          router.push(`/player/${restored.id}`);
        } else {
          toast.show('Undo window expired.');
        }
      },
    });
  };

  let curDay: string | null = null;

  return (
    <>
      <Stack.Screen
        options={{
          title: p.name,
          headerRight: () => (
            <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/player-form', params: { id: p.id } })}>
              <Pencil size={20} color={color.accent.text} strokeWidth={1.75} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.wrap}>
        {/* HERO */}
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <View style={{ height: 3, backgroundColor: SEAM[cl.dot] || color.border.strong }} />
          <Text style={styles.watermark}>{CT.initials(p.name)}</Text>
          <View style={{ flexDirection: 'row', padding: space.x5, gap: space.x4, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x3 }}>
                <Avatar name={p.name} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.h2, { color: color.ink.hi, fontFamily: font.sansBold }]}>{p.name}</Text>
                  <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>{chips.join(' · ')}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginTop: space.x3 }}>
                {d.grade ? (
                  d.grade.band === 'plus' ? (
                    <PillBadge label={`Plus tools · ${d.grade.grade}`} tone="accent" />
                  ) : (
                    <PillBadge
                      label={`${d.grade.band === 'average' ? 'Average' : 'Developing'} · ${d.grade.grade}`}
                      tone="neutral"
                    />
                  )
                ) : (
                  <PillBadge label="Unrated" tone="neutral" />
                )}
                {d.dev ? (
                  <PillBadge label={`${d.dev.sign}${d.dev.mag} dev`} tone={d.dev.tone === 'ok' ? 'ok' : d.dev.tone === 'danger' ? 'danger' : 'neutral'} />
                ) : null}
              </View>
              <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
                {d.grade ? `20–80 scale · avg of ${d.grade.n} tool${d.grade.n === 1 ? '' : 's'}` : 'No graded tools yet'}
              </Text>
            </View>
            <DiamondRing
              size={88}
              pct={d.grade ? d.grade.avgPct : 0}
              valueText={d.grade ? String(d.grade.grade) : '—'}
              eyebrow="Grade"
            />
          </View>
        </Card>

        {/* arm strip */}
        <Card style={{ paddingVertical: space.x3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x3 }}>
            <View style={[styles.statusDot, { backgroundColor: SEAM[cl.dot] || color.border.strong }]} />
            <Text style={[type.sm, { color: color.ink.strong, fontFamily: font.sansSemiBold, flex: 1 }]}>{cl.label}</Text>
            {cl.v ? (
              <Num style={{ ...type.sm, color: color.ink.secondary }}>
                {cl.v.cleared ? `${cl.v.remainingToday} throws left today` : cl.v.reasons?.[0] || ''}
              </Num>
            ) : null}
          </View>
        </Card>

        {/* training program */}
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Eyebrow>Training program</Eyebrow>
            <Pressable
              onPress={() => router.push({ pathname: '/session-log', params: { playerId: p.id } })}
              style={styles.smallBtn}>
              <ClipboardCheck size={14} color={color.accent.text} strokeWidth={1.75} />
              <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Log lesson</Text>
            </Pressable>
          </View>
          {d.assigns.length ? (
            d.assigns.map((a: any) => {
              const prog = CT.store.getById('programs', a.programId);
              if (!prog) return null;
              const logs = CT.store.where('sessionLogs', 'assignmentId', a.id);
              const adh = CT.programs.adherenceFor(prog, a, logs);
              const wk = CT.programs.weekIndexFor(a, prog);
              const loggedToday = logs.some((l: any) => l.date === CT.todayISO());
              return (
                <View key={a.id} style={{ marginTop: space.x3, borderTopWidth: 1, borderTopColor: color.border.divider, paddingTop: space.x3 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold, flex: 1 }]}>{prog.name}</Text>
                    {a.status !== 'active' ? (
                      <PillBadge label="Paused" tone="warn" />
                    ) : loggedToday ? (
                      <PillBadge label="Logged today" tone="ok" />
                    ) : (
                      <PillBadge label="Not logged" tone="neutral" />
                    )}
                  </View>
                  <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
                    {prog.type} · week {wk + 1}/{prog.weeks}
                    {adh.due ? ` · ${adh.done}/${adh.due} due` : ''}
                  </Text>
                  {adh.pct != null ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2, marginTop: space.x2 }}>
                      <DiamondMeter pct={adh.pct} small label={`Adherence ${adh.pct}%`} />
                      <Num style={{ ...type.data, color: color.ink.strong }}>{`${adh.pct}%`}</Num>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: space.x2, marginTop: space.x3, flexWrap: 'wrap' }}>
                    {a.status === 'active' && (prog.daysPerWeek || 0) !== 0 ? (
                      <Btn
                        label={loggedToday ? 'Log another session' : 'Log session'}
                        tone={loggedToday ? 'ghost' : 'primary'}
                        onPress={() =>
                          router.push({ pathname: '/session-log', params: { playerId: p.id, assignmentId: a.id } })
                        }
                        style={{ flex: 1 }}
                      />
                    ) : null}
                    <Btn label="View program" tone="ghost" onPress={() => router.push(`/program/${prog.id}`)} style={{ flex: 1 }} />
                  </View>
                </View>
              );
            })
          ) : (
            <>
              <Text style={[type.sm, { color: color.ink.secondary, marginTop: space.x2, marginBottom: space.x3 }]}>
                No active program — generate one from this player's assessed numbers, or assign an existing program from
                Train.
              </Text>
              <View style={{ flexDirection: 'row', gap: space.x2, flexWrap: 'wrap' }}>
                <Btn label="Generate a program" onPress={() => router.push(`/generate/${p.id}`)} style={{ flex: 1 }} />
                <Btn label="Assign existing" tone="ghost" onPress={() => router.push('/(tabs)/train')} style={{ flex: 1 }} />
              </View>
            </>
          )}
        </Card>

        {/* tool grades */}
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Eyebrow>Tool grades</Eyebrow>
            <Pressable onPress={() => router.push({ pathname: '/assess/new', params: { pid: p.id } })} style={styles.smallBtn}>
              <ClipboardCheck size={14} color={color.accent.text} strokeWidth={1.75} />
              <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>New assessment</Text>
            </Pressable>
          </View>
          <Text style={[type.label, { color: color.ink.muted, marginTop: 2 }]}>
            {d.band ? `Percentile vs ${d.band} · Baseball-Savant scale` : 'Percentile vs age band'}
          </Text>
          {d.tools.length ? (
            <View style={{ marginTop: space.x2 }}>
              {d.tools.map((t: any) => {
                const pctR = Math.round(t.pct);
                const open = expandedTool === t.key;
                return (
                  <View key={t.key}>
                    <Pressable
                      onPress={() => setExpandedTool(open ? null : t.key)}
                      style={styles.toolRow}
                      accessibilityRole="button">
                      <Text style={[type.data, { color: color.ink.body, width: 108 }]} numberOfLines={1}>
                        {t.label}
                      </Text>
                      <DiamondMeter pct={pctR} label={`${t.label}: ${pctR}th percentile`} />
                      <Num style={{ ...type.data, color: color.ink.strong, width: 64, textAlign: 'right' }}>
                        {`${derive.round1(t.value)}${t.unit === '%' ? '%' : ''}`}
                      </Num>
                      <Num style={{ ...type.data, color: color.ink.secondary, width: 26, textAlign: 'right' }}>{pctR}</Num>
                    </Pressable>
                    {open ? <MetricTrend playerId={p.id} metricKey={t.key} band={d.band} /> : null}
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={[type.sm, { color: color.ink.secondary, marginTop: space.x2 }]}>
              No age-band tool benchmarks yet — log Exit Velo, Fastball, 60-yard, etc. in an assessment to populate tool
              grades.
            </Text>
          )}
        </Card>

        {/* metric trends by group */}
        <Card>
          <Eyebrow>Trends</Eyebrow>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginTop: space.x2 }}>
            {TREND_GROUPS.map((g) => (
              <Chip
                key={g.key}
                label={g.label}
                active={trendGroup === g.key}
                onPress={() => {
                  haptics.selection();
                  setTrendGroup(g.key);
                  setExpandedMetric(null);
                }}
                compact
              />
            ))}
          </View>
          {groupMetrics.length ? (
            <View style={{ marginTop: space.x2 }}>
              {groupMetrics.map((m: any) => {
                const open = expandedMetric === m.key;
                const readings = derive.metricReadings(p.id, m.key);
                const latest = readings[readings.length - 1];
                return (
                  <View key={m.key}>
                    <Pressable onPress={() => setExpandedMetric(open ? null : m.key)} style={styles.metricRow}>
                      <TrendingUp size={16} color={color.ink.muted} strokeWidth={1.75} />
                      <Text style={[type.sm, { color: color.ink.body, flex: 1 }]}>{m.label}</Text>
                      <Num style={{ ...type.data, color: color.ink.strong }}>
                        {`${derive.round1(latest.value)}${m.unit ? ` ${m.unit}` : ''}`}
                      </Num>
                      {open ? (
                        <ChevronUp size={16} color={color.ink.muted} strokeWidth={1.75} />
                      ) : (
                        <ChevronDown size={16} color={color.ink.muted} strokeWidth={1.75} />
                      )}
                    </Pressable>
                    {open ? <MetricTrend playerId={p.id} metricKey={m.key} band={d.band} /> : null}
                  </View>
                );
              })}
              <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
                Numbers are framed as trend vs. self, not pass/fail.
              </Text>
            </View>
          ) : (
            <Text style={[type.sm, { color: color.ink.secondary, marginTop: space.x2 }]}>
              No {trendGroup} data yet — log metrics in a lesson's Quick numbers (assessments ship next stage).
            </Text>
          )}
        </Card>

        {/* fielding reliability */}
        {fieldStats ? (
          <Card>
            <Eyebrow>Fielding</Eyebrow>
            <View style={{ flexDirection: 'row', gap: space.x4, marginTop: space.x2 }}>
              <View>
                <Eyebrow>FLD%</Eyebrow>
                <Num style={{ ...type.h3, color: color.ink.hi }}>{CT.stats.fmtRate(fieldStats.fieldingPct)}</Num>
              </View>
              <View>
                <Eyebrow>PO + A</Eyebrow>
                <Num style={{ ...type.h3, color: color.ink.hi }}>{fieldStats.po + fieldStats.a}</Num>
              </View>
              <View>
                <Eyebrow>Errors</Eyebrow>
                <Num style={{ ...type.h3, color: color.ink.hi }}>{fieldStats.e}</Num>
              </View>
            </View>
            <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
              FLD% measures reliability, not ranking — youth defense is volatile, read it as a trend.
            </Text>
          </Card>
        ) : null}

        {/* activity */}
        <Text style={[type.h3, { color: color.ink.hi, marginTop: space.x2 }]}>Activity</Text>
        {d.events.length ? (
          <View>
            {d.events.map((ev: any, i: number) => {
              const header =
                ev.date !== curDay ? ((curDay = ev.date), <FeedDay key={`d${i}`} label={derive.dayLabel(ev.date)} />) : null;
              return (
                <View key={i}>
                  {header}
                  <FeedRow
                    kind={ev.kind}
                    title={ev.title}
                    outcome={ev.outcome}
                    time={derive.relShort(ev.date)}
                    deltas={(ev.deltas || []).map((dl: any) => {
                      if (dl.first) return { text: `${dl.label} ${dl.valueText}`, tone: 'neutral' as const };
                      const dp = derive.deltaParts(dl.net, dl.lowerBetter, dl.raw);
                      const unit = dl.unit ? ` ${dl.unit}` : '';
                      const text = dl.valueText
                        ? `${dl.label} ${dl.valueText} · ${dp.sign}${dp.mag}${unit} vs last`
                        : `${dl.label} ${dp.sign}${dp.mag}${unit}`;
                      return { text, tone: dp.tone };
                    })}
                  />
                </View>
              );
            })}
          </View>
        ) : (
          <EmptyState
            icon={Activity}
            title="No activity yet"
            msg="Log a session, assessment, or game for this player to build the timeline."
            actionLabel="Log lesson"
            onAction={() => router.push({ pathname: '/session-log', params: { playerId: p.id } })}
          />
        )}

        {/* danger zone */}
        <Card style={{ borderColor: color.danger.border, backgroundColor: color.danger.soft }}>
          <Text style={[type.h4, { color: color.danger.text }]}>Remove {p.name}</Text>
          <Text style={[type.label, { color: color.ink.body, marginTop: space.x1 }]}>
            Deletes this player and all their assessments, readings, lessons, workload, and program assignments. Games
            stay — only their stat lines are removed. 10-minute undo.
          </Text>
          <View style={{ flexDirection: 'row', gap: space.x2, marginTop: space.x3 }}>
            <Pressable
              onPress={async () => {
                try {
                  const res = await io.exportPlayer(p.id);
                  if (res) {
                    haptics.success();
                    toast.show(`Exported ${res.filename}`);
                  }
                } catch (e: any) {
                  haptics.error();
                  toast.show(e?.message || 'Export failed — could not export.');
                }
              }}
              style={styles.ghostBtn}>
              <Download size={16} color={color.ink.strong} strokeWidth={1.75} />
              <Text style={[type.label, { color: color.ink.strong, fontFamily: font.sansSemiBold }]}>Export JSON</Text>
            </Pressable>
            <Pressable onPress={() => setConfirmDelete(true)} style={styles.dangerBtn}>
              <Trash2 size={16} color="#FFFFFF" strokeWidth={1.75} />
              <Text style={[type.label, { color: '#FFFFFF', fontFamily: font.sansSemiBold }]}>Delete player</Text>
            </Pressable>
          </View>
        </Card>

        <View style={{ height: space.x8 }} />
      </ScrollView>

      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${p.name}?`}
        confirmLabel="Delete player"
        onConfirm={onDelete}>
        <Text style={[type.sm, { color: color.ink.body, marginBottom: space.x3 }]}>
          Deleting <Text style={{ fontFamily: font.sansSemiBold }}>{p.name}</Text> removes:
        </Text>
        {d.snapshot ? (
          <View style={{ marginBottom: space.x3 }}>
            {DELETE_INV.map(([key, label]) => {
              const n = (d.snapshot.removed[key] || []).length;
              if (!n) return null;
              return (
                <View key={key} style={styles.invRow}>
                  <Text style={[type.sm, { color: color.ink.body }]}>{label}</Text>
                  <Num style={{ ...type.sm, color: color.ink.hi }}>{n}</Num>
                </View>
              );
            })}
            {DELETE_INV.every(([key]) => !(d.snapshot.removed[key] || []).length) ? (
              <Text style={[type.sm, { color: color.ink.muted }]}>No logged data yet — just the player record.</Text>
            ) : null}
          </View>
        ) : null}
        <Text style={[type.label, { color: color.ink.muted }]}>
          Games stay (team records); only this player's stat lines are removed. Alerts recompute automatically. You'll
          have a 10-minute undo window.
        </Text>
      </ConfirmSheet>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  watermark: {
    position: 'absolute',
    right: space.x3,
    top: -space.x4,
    fontFamily: font.sansBold,
    fontSize: 96,
    color: 'rgba(15,23,42,0.04)',
  },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x1,
    backgroundColor: color.accent.soft,
    borderRadius: radius.pill,
    paddingHorizontal: space.x3,
    paddingVertical: space.x1,
    minHeight: 32,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    minHeight: touch.min,
    paddingVertical: space.x1,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    minHeight: touch.min,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x1,
    backgroundColor: color.surface.card,
    borderWidth: 1,
    borderColor: color.border.default,
    borderRadius: radius.control,
    paddingHorizontal: space.x3,
    minHeight: touch.min,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x1,
    backgroundColor: color.danger.fill,
    borderRadius: radius.control,
    paddingHorizontal: space.x3,
    minHeight: touch.min,
  },
  invRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: space.x1,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
});
