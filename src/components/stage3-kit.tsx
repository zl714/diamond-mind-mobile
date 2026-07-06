/* stage3-kit.tsx — shared training-loop pieces:
   • PctCapsule — "P##" + flat DiamondMeter percentile capsule (assess wizard
     live preview, receipt rows, latest values).
   • Staggered — 60ms-per-item cascade wrapper (receipt ring row + generator
     reveal — the sanctioned reveal moment; reduced-motion renders instantly).
   • AdherenceBars — labeled horizontal bar list on the track token, status-
     colored by threshold (ok ≥75 / warn <75 / danger <50) with the value
     always printed (never color alone). Single measure → no legend.
   • IntensityChip — High/Med/Low/Recovery day chips.
   • WeekGrid — grouped week × day read grid (program detail + wizard preview).
   • AssignmentCard — player-on-program card w/ week/logged/adherence KPIs.
   • AssignSheet — assign a program: eligibility-gated player picks, start
     date, days-of-week chips. */
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar, Chip, Field, Num, PillBadge } from '@/components/kit';
import { DiamondMeter } from '@/components/DiamondMeter';
import { Sheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import derive from '@/lib/derive';
import dP from '@/lib/derive-programs';
import * as haptics from '@/lib/haptics';
import { color, font, motion, radius, space, touch, type } from '@/lib/theme';

// ---------------------------------------------------------------------------
// PctCapsule
// ---------------------------------------------------------------------------
export function PctCapsule({ pct, band }: { pct: number; band?: string | null }) {
  const p = Math.round(pct);
  return (
    <View style={styles.capsuleRow}>
      <Num style={{ ...type.data, color: derive.savantColor(p), minWidth: 34 }}>{`P${p}`}</Num>
      <DiamondMeter pct={p} small label={`${p}th percentile${band ? ` vs ${band}` : ''}`} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Staggered — children fade/slide in i*60ms apart (reveal + receipt rings)
// ---------------------------------------------------------------------------
export function Staggered({ index, children }: { index: number; children: ReactNode }) {
  const [show, setShow] = useState(index === 0);
  useEffect(() => {
    if (show) return;
    let t: ReturnType<typeof setTimeout> | null = null;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((reduced) => {
        if (reduced) setShow(true);
        else t = setTimeout(() => setShow(true), index * motion.revealStagger);
      })
      .catch(() => setShow(true));
    return () => {
      if (t) clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!show) return <View style={{ opacity: 0 }}>{children}</View>;
  return <>{children}</>;
}

// ---------------------------------------------------------------------------
// AdherenceBars — dataviz: bar-on-track rows, direct-labeled, status-colored
// ---------------------------------------------------------------------------
const TONE_FILL = { ok: color.ok.fill, warn: color.warn.fill, danger: color.danger.fill, neutral: color.ink.muted };
const TONE_TEXT = { ok: color.ok.text, warn: color.warn.text, danger: color.danger.text, neutral: color.ink.secondary };

export function AdherenceBars({ bars }: { bars: { name: string; pct: number; done: number; due: number }[] }) {
  return (
    <View style={{ gap: space.x3 }}>
      {bars.map((b) => {
        const tone = dP.adherenceTone(b.due ? b.pct : null) as keyof typeof TONE_FILL;
        return (
          <View key={b.name}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.x1 }}>
              <Text style={[type.label, { color: color.ink.body, fontFamily: font.sansMedium }]} numberOfLines={1}>
                {b.name}
              </Text>
              <Num style={{ ...type.data, color: TONE_TEXT[tone] }}>
                {b.due ? `${b.pct}% · ${b.done}/${b.due}` : '— no due days yet'}
              </Num>
            </View>
            <View
              style={styles.barTrack}
              accessibilityRole="progressbar"
              accessibilityLabel={`${b.name} adherence ${b.pct}%`}
              accessibilityValue={{ min: 0, max: 100, now: b.pct }}>
              <View
                style={[
                  styles.barFill,
                  { width: `${Math.max(0, Math.min(100, b.pct))}%`, backgroundColor: TONE_FILL[tone] },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// IntensityChip
// ---------------------------------------------------------------------------
const INT_TONE: Record<string, { bg: string; fg: string }> = {
  high: { bg: color.danger.soft, fg: color.danger.text },
  medium: { bg: color.warn.soft, fg: color.warn.text },
  low: { bg: color.surface.chip, fg: color.ink.secondary },
  recovery: { bg: color.ok.soft, fg: color.ok.text },
};

export function IntensityChip({ intensity }: { intensity: string | null }) {
  if (!intensity) return null;
  const t = INT_TONE[intensity] || INT_TONE.low;
  return (
    <View style={[styles.intChip, { backgroundColor: t.bg }]}>
      <Text style={[type.label, { fontSize: 11, color: t.fg }]}>{dP.INT_LABEL[intensity] || intensity}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// WeekGrid — grouped week accordions (identical consecutive weeks collapse)
// ---------------------------------------------------------------------------
export function WeekGrid({
  groups,
  openIndex,
}: {
  groups: any[];
  openIndex?: number; // group containing the current week starts open
}) {
  const initial = openIndex != null && openIndex >= 0 ? openIndex : 0;
  const [open, setOpen] = useState<Record<number, boolean>>({ [initial]: true });
  return (
    <View style={{ gap: space.x2 }}>
      {groups.map((g, i) => {
        const label = g.to > g.from ? `Weeks ${g.from + 1}–${g.to + 1}` : `Week ${g.from + 1}`;
        const isOpen = !!open[i];
        return (
          <View key={i} style={styles.weekBox}>
            <Pressable
              onPress={() => setOpen((prev) => ({ ...prev, [i]: !prev[i] }))}
              style={styles.weekHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}>
              <Num mono style={{ ...type.data, color: color.ink.hi }}>{label}</Num>
              <Text style={[type.label, { color: color.accent.text }]}>{isOpen ? 'Hide' : 'Show'}</Text>
            </Pressable>
            {isOpen
              ? g.days.map((d: any, di: number) => (
                  <View key={di} style={styles.dayBox}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2 }}>
                      <Num mono style={{ ...type.label, color: color.ink.secondary, minWidth: 34 }}>{d.label}</Num>
                      <IntensityChip intensity={d.intensity} />
                      {d.inherit && d.items.length ? (
                        <Text style={[type.label, { fontSize: 11, color: color.ink.muted }]}>repeats wk 1</Text>
                      ) : null}
                    </View>
                    {d.title ? (
                      <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold, marginTop: 2 }]}>
                        {d.title}
                      </Text>
                    ) : null}
                    {d.items.length ? (
                      d.items.map((it: any, ii: number) => {
                        const lbl = dP.itemLabel(it);
                        return (
                          <View key={ii} style={{ flexDirection: 'row', gap: space.x2, marginTop: space.x1 }}>
                            <Text style={[type.label, { color: color.ink.muted }]}>{lbl.kind === 'drill' ? '◆' : '☐'}</Text>
                            <Text
                              style={[
                                type.sm,
                                { color: lbl.missing ? color.ink.muted : color.ink.body, flex: 1 },
                              ]}>
                              {lbl.text}
                              {lbl.note ? <Text style={{ color: color.ink.muted }}> · {lbl.note}</Text> : null}
                            </Text>
                          </View>
                        );
                      })
                    ) : (
                      <Text style={[type.label, { color: color.ink.muted, marginTop: space.x1 }]}>Rest / free</Text>
                    )}
                  </View>
                ))
              : null}
          </View>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// AssignmentCard (web assignmentCard parity)
// ---------------------------------------------------------------------------
export function AssignmentCard({ a, onChanged }: { a: any; onChanged?: () => void }) {
  const toast = useToast();
  const player = CT.store.getPlayer(a.playerId);
  const program = CT.store.getById('programs', a.programId);
  const [confirmRemove, setConfirmRemove] = useState(false);
  if (!player || !program) return null;
  const adh = dP.adherence(a);
  const wk = CT.programs.weekIndexFor(a, program);
  const logs = dP.logsForAssignment(a.id);
  const loggedToday = logs.some((l: any) => l.date === CT.todayISO());
  const overlay = (program.daysPerWeek || 0) === 0;

  return (
    <View style={styles.assignCard}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2 }}>
        <Avatar name={player.name} size={32} />
        <View style={{ flex: 1 }}>
          <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{player.name}</Text>
          <Text style={[type.label, { color: color.ink.secondary }]} numberOfLines={1}>
            {program.name} · {dP.dowLabel(a.daysOfWeek)}
          </Text>
        </View>
        <PillBadge label={a.status} tone={a.status === 'active' ? 'accent' : 'neutral'} />
      </View>
      <View style={styles.kpiRow}>
        {[
          ['Week', `${wk + 1}/${program.weeks}`],
          ['Logged', `${logs.length}${adh.due ? `/${adh.due}` : ''}`],
          ['Adherence', adh.pct == null ? '—' : `${adh.pct}%`],
        ].map(([k, v]) => (
          <View key={k} style={{ flex: 1 }}>
            <Text style={[type.label, { fontSize: 11, color: color.ink.muted }]}>{k}</Text>
            <Num style={{ ...type.h4, color: color.ink.hi }}>{v}</Num>
          </View>
        ))}
      </View>
      {program.clinicianRequired ? (
        <Text style={[type.label, { color: color.danger.text, marginTop: space.x2 }]}>
          Clinician-supervised program — confirm clearance before progressing.
        </Text>
      ) : null}
      {overlay ? (
        <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
          Compliance overlay — tracked via Pitch Smart, nothing to log.
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.x2, marginTop: space.x3, flexWrap: 'wrap' }}>
        {!overlay && a.status === 'active' ? (
          <Chip
            label={loggedToday ? 'Log another' : 'Log session'}
            active={!loggedToday}
            compact
            onPress={() => router.push({ pathname: '/session-log', params: { playerId: a.playerId, assignmentId: a.id } })}
          />
        ) : null}
        <Chip
          label={a.status === 'active' ? 'Pause' : 'Resume'}
          compact
          onPress={() => {
            CT.store.update('programAssignments', a.id, { status: a.status === 'active' ? 'paused' : 'active' });
            toast.show(a.status === 'active' ? 'Paused' : 'Resumed');
            onChanged?.();
          }}
        />
        <Pressable
          onPress={() => setConfirmRemove(true)}
          style={styles.removeBtn}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${player.name} from ${program.name}`}>
          <Text style={[type.label, { color: color.danger.text, fontFamily: font.sansMedium }]}>Remove</Text>
        </Pressable>
      </View>
      <Sheet
        visible={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="Remove assignment"
        cta="Remove"
        ctaTone="danger"
        onCta={() => {
          CT.store.remove('programAssignments', a.id);
          setConfirmRemove(false);
          haptics.error();
          toast.show('Assignment removed');
          onChanged?.();
        }}>
        <Text style={[type.body, { color: color.ink.body }]}>
          Remove this program assignment? Already-logged sessions stay in the player&apos;s history.
        </Text>
      </Sheet>
    </View>
  );
}

// ---------------------------------------------------------------------------
// AssignSheet (web openAssign parity — eligibility gates + dow chips)
// ---------------------------------------------------------------------------
export function AssignSheet({
  program,
  visible,
  onClose,
  presetPlayerId,
}: {
  program: any;
  visible: boolean;
  onClose: () => void;
  presetPlayerId?: string;
}) {
  const toast = useToast();
  const [picked, setPicked] = useState<Record<string, boolean>>(presetPlayerId ? { [presetPlayerId]: true } : {});
  const [startDate, setStartDate] = useState(CT.todayISO());
  const [dows, setDows] = useState<Record<number, boolean>>({});

  if (!program) return null;
  const players = CT.store.getPlayers();

  const onAssign = () => {
    const ids = Object.keys(picked).filter((k) => picked[k]);
    if (!ids.length) {
      haptics.error();
      toast.show('Select at least one eligible player.');
      return;
    }
    const start = startDate || CT.todayISO();
    const daysOfWeek = Object.keys(dows).filter((k) => dows[Number(k)]).map(Number);
    const dpw = Math.max(1, program.daysPerWeek || 1);
    if (daysOfWeek.length && daysOfWeek.length !== dpw) {
      toast.show(`Heads up: ${CT.plural(daysOfWeek.length, 'training day')} picked for a ${dpw}-day/week program.`);
    }
    let assigned = 0;
    ids.forEach((pid) => {
      const player = CT.store.getPlayer(pid);
      if (!player || !CT.programs.eligibility(program, player).eligible) return;
      CT.store.insert('programAssignments', {
        playerId: pid,
        programId: program.id,
        startDate: start,
        daysOfWeek: daysOfWeek.length ? daysOfWeek : null,
        status: 'active',
      });
      assigned++;
    });
    haptics.impactMedium();
    toast.show(assigned ? `Assigned to ${CT.plural(assigned, 'player')}` : 'No eligible players assigned');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={`Assign — ${program.name}`} cta="Assign program" onCta={onAssign}>
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x3 }]}>
        {program.name} · {program.type} · {program.weeks}w × {Math.max(1, program.daysPerWeek || 1)}d
      </Text>
      {program.clinicianRequired ? (
        <View style={styles.referral}>
          <Text style={[type.label, { color: color.danger.text }]}>
            Clinician supervision REQUIRED for this program.
          </Text>
        </View>
      ) : null}
      <Field label="Start date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} keyboardType="numbers-and-punctuation" />
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Training days</Text>
      <Text style={[type.label, { fontSize: 11, color: color.ink.muted, marginBottom: space.x2 }]}>
        Weekdays drive the Home &quot;Today&quot; list. Leave empty for flexible scheduling.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
        {dP.DOW.map((label: string, n: number) => (
          <Chip
            key={n}
            label={label}
            compact
            active={!!dows[n]}
            onPress={() => {
              haptics.selection();
              setDows((prev) => ({ ...prev, [n]: !prev[n] }));
            }}
          />
        ))}
      </View>
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x2 }]}>Assign to players</Text>
      {players.map((p: any) => {
        const elig = CT.programs.eligibility(program, p);
        const already = dP.assignmentsFor(program.id).some((x: any) => x.playerId === p.id);
        const blocked = !elig.eligible || already;
        const age = CT.model.ageFromBirthdate(p.birthdate);
        const isPicked = !!picked[p.id] && !blocked;
        const redArm =
          program.type === 'throwing' && CT.model.isPitcher(p)
            ? CT.pitchsmart.evaluate(p, CT.store.byPlayer('workloadLogs', p.id)).status === 'red'
            : false;
        return (
          <Pressable
            key={p.id}
            disabled={blocked}
            onPress={() => {
              haptics.selection();
              setPicked((prev) => ({ ...prev, [p.id]: !prev[p.id] }));
            }}
            style={[styles.pickRow, blocked && { opacity: 0.5 }]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isPicked, disabled: blocked }}>
            <View style={[styles.checkbox, isPicked && { backgroundColor: color.accent.text, borderColor: color.accent.text }]}>
              {isPicked ? <Text style={{ color: '#FFF', fontSize: 12, fontFamily: font.sansBold }}>✓</Text> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansMedium }]}>
                {p.name}
                <Text style={[type.label, { color: color.ink.muted }]}>
                  {'  '}
                  {age != null ? `${age}y · ` : ''}
                  {CT.model.bandFor(p) || '—'}
                </Text>
              </Text>
              <Text style={[type.label, { fontSize: 11, color: blocked ? color.danger.text : color.ink.muted }]} numberOfLines={2}>
                {already ? 'Already on this program.' : elig.reason}
                {redArm && !blocked ? ' Arm is RED today — Pitch Smart gates apply at log time.' : ''}
              </Text>
            </View>
            <PillBadge
              label={already ? 'Assigned' : elig.eligible ? 'OK' : 'Blocked'}
              tone={already ? 'neutral' : elig.eligible ? (program.clinicianRequired ? 'warn' : 'ok') : 'danger'}
            />
          </Pressable>
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  capsuleRow: { flexDirection: 'row', alignItems: 'center', gap: space.x2, flex: 1 },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: color.track, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  intChip: {
    borderRadius: radius.chip,
    paddingHorizontal: space.x2,
    paddingVertical: 2,
  },
  weekBox: {
    borderWidth: 1,
    borderColor: color.border.subtle,
    borderRadius: radius.control,
    backgroundColor: color.surface.card,
    overflow: 'hidden',
  },
  weekHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: touch.min,
    paddingHorizontal: space.x3,
    backgroundColor: color.surface.chip,
  },
  dayBox: {
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
    borderTopWidth: 1,
    borderTopColor: color.border.divider,
  },
  assignCard: {
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
    padding: space.x4,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: space.x3,
    marginTop: space.x3,
    paddingTop: space.x3,
    borderTopWidth: 1,
    borderTopColor: color.border.divider,
  },
  removeBtn: {
    minHeight: 34,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.danger.border,
    backgroundColor: color.danger.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  referral: {
    backgroundColor: color.danger.soft,
    borderWidth: 1,
    borderColor: color.danger.border,
    borderRadius: radius.control,
    padding: space.x3,
    marginBottom: space.x3,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    minHeight: touch.field,
    paddingVertical: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.chip,
    borderWidth: 1.5,
    borderColor: color.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
