/* session-log — the SHARED "Log a session / lesson" sheet, the <15s core
   surface (web views/session-log.js parity). Launched from the Mound, Home
   Today rows, the player profile, and onboarding.
   • PROGRAM mode (assignmentId param): that program day's items as a
     pre-checked checklist; throws field on throwing-type programs.
   • LESSON mode (v4 — no assignment): player picker chips (last-logged
     pinned first), FOCUS chips (default = settings.lessonFocusDefault),
     collapsed Quick-numbers block saving REAL metricReadings, drills picker.
   • Both: notes, RPE 1-10 chips, coach rating Δ chips, and a THROWS count
     with a LIVE Pitch Smart readout that HARD-BLOCKS saving when red
     (CTA disabled + relabeled; notificationError on attempted tap).
   Saving = ONE sessionLog + an idempotent workloadLog append tagged
   sourceRef {kind:'session'} when throws > 0. */
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Chip, Field, Num } from '@/components/kit';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import derive from '@/lib/derive';
import * as haptics from '@/lib/haptics';
import { color, font, radius, space, touch, type } from '@/lib/theme';

function SectionLabel({ children }: { children: string }) {
  return <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>{children}</Text>;
}

export default function SessionLogSheet() {
  const params = useLocalSearchParams<{
    playerId?: string;
    assignmentId?: string;
    weekIndex?: string;
    dayIndex?: string;
    date?: string;
  }>();
  const toast = useToast();

  const players = useMemo(() => derive.playersByRecentLog(), []);
  const assignment = params.assignmentId ? CT.store.getById('programAssignments', params.assignmentId) : null;
  const program = assignment ? CT.store.getById('programs', assignment.programId) : null;
  const lesson = !program;

  const pickPlayer = lesson && !params.playerId;
  const [playerId, setPlayerId] = useState<string>(
    params.playerId || assignment?.playerId || players[0]?.id || '',
  );
  const player = CT.store.getPlayer(playerId);

  const settings = CT.store.getSettings();
  const initialFocus = (() => {
    const f = settings.lessonFocusDefault || 'hitting';
    return CT.model.SESSION_FOCUS.indexOf(f) >= 0 ? f : 'hitting';
  })();
  const [focus, setFocus] = useState<string>(initialFocus);
  const [date, setDate] = useState<string>(params.date || CT.todayISO());
  const [throwsStr, setThrowsStr] = useState('');
  const [rpe, setRpe] = useState<number | null>(null);
  const [ratingDelta, setRatingDelta] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [drillsOpen, setDrillsOpen] = useState(lesson);
  const [qnOpen, setQnOpen] = useState(false);
  const [extraDrills, setExtraDrills] = useState<Record<string, boolean>>({});
  const [qn, setQn] = useState<Record<string, string>>({});
  const [basePath, setBasePath] = useState('60');

  // Program day + checklist state.
  const wk = program
    ? params.weekIndex != null && params.weekIndex !== ''
      ? Number(params.weekIndex)
      : CT.programs.weekIndexFor(assignment, program)
    : 0;
  const di = params.dayIndex != null && params.dayIndex !== '' ? Number(params.dayIndex) : 0;
  const day = program ? CT.programs.dayFor(program, wk, di) : null;
  const [itemChecks, setItemChecks] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    (day?.items || []).forEach((it: any) => (init[it.id] = true));
    return init;
  });

  if (!players.length || !player) {
    return (
      <View style={styles.wrap}>
        <View style={styles.grabber} />
        <Text style={[type.h3, { color: color.ink.hi }]}>Log a session</Text>
        <Text style={[type.body, { color: color.ink.secondary, marginTop: space.x3 }]}>
          Add a player first — the roster is empty.
        </Text>
        <Pressable style={[styles.cta, { backgroundColor: color.accent.text, marginTop: space.x6 }]} onPress={() => router.back()}>
          <Text style={[type.h4, { color: '#FFFFFF' }]}>Close</Text>
        </Pressable>
      </View>
    );
  }

  const showThrows = derive.showThrowsFor(program, player, lesson ? focus : null);
  const throwsN = throwsStr === '' ? null : Math.max(0, Math.round(Number(throwsStr) || 0));
  const readout = showThrows ? derive.throwsReadout(player, date || CT.todayISO(), throwsN) : null;
  const hardBlocked = !!(readout && readout.blocked && throwsN != null && throwsN > 0);

  const quickSpecs = lesson ? derive.quickMetricsFor(focus, player) : [];

  const drillLib: any[] = CT.store.drillLibrary();
  const drillCats: string[] = (() => {
    let cats = CT.model.DRILL_CATEGORIES.slice();
    const lead = lesson ? ({ hitting: 'hitting', throwing: 'throwing', fielding: 'fielding', speed: 'speed', strength: 'strength' } as any)[focus] : null;
    if (lead && cats.indexOf(lead) >= 0) cats = [lead].concat(cats.filter((c: string) => c !== lead));
    return cats;
  })();

  const drillLabel = (it: any) => {
    const d = CT.store.getDrill(it.drillId);
    let label = d ? d.name : 'Removed drill';
    if (it.sets) label += ` — ${it.sets}×${it.reps || '?'}`;
    if (it.notes) label += ` · ${it.notes}`;
    return label;
  };

  const onSave = () => {
    if (!date) {
      toast.show('Date is required.');
      haptics.error();
      return;
    }
    // HARD BLOCK — re-evaluated at save time, never cached.
    if (throwsN != null && throwsN > 0 && showThrows) {
      const check = derive.throwsReadout(player, date, throwsN);
      if (check.blocked) {
        haptics.error();
        toast.show(
          'Blocked by Pitch Smart: ' +
            (check.v.cleared
              ? `only ${check.v.remainingToday} throws left for ${check.v.ageBand}.`
              : check.v.reasons[0] || 'not cleared to throw.'),
        );
        return;
      }
    }

    // Quick numbers: validate BEFORE inserting anything.
    const readings: any[] = [];
    const warnings: string[] = [];
    if (lesson) {
      let firstError: string | null = null;
      quickSpecs.forEach((s: any) => {
        if (firstError) return;
        const raw = (qn[s.key] || '').trim();
        if (raw === '') return; // blank = not measured
        const m = CT.model.metric(s.key);
        const reading = {
          playerId: player.id,
          metricKey: s.key,
          value: Number(raw),
          unit: m.unit,
          aggregation: 'max',
          context: s.context,
          device: 'manual',
          confidence: 'med',
          basePath: s.basePath ? Number(basePath) || null : null,
          source: 'session',
          date,
        };
        const v = CT.model.validateMetricReading(reading, player);
        if (!v.ok) {
          firstError = v.errors[0];
          return;
        }
        v.warnings.forEach((w: string) => warnings.push(w));
        readings.push(reading);
      });
      if (firstError) {
        haptics.error();
        toast.show(firstError);
        return;
      }
    }

    const log = CT.store.insert('sessionLogs', {
      playerId: player.id,
      date,
      focus: lesson ? focus : null,
      assignmentId: assignment ? assignment.id : null,
      programDayRef: program ? { weekIndex: wk, dayIndex: di } : null,
      itemChecks,
      extraDrillIds: Object.keys(extraDrills).filter((k) => extraDrills[k]),
      notes,
      rpe,
      throws: showThrows ? throwsN : null,
      ratingDelta: ratingDelta != null && Number.isFinite(ratingDelta) ? ratingDelta : null,
    });

    readings.forEach((r) => CT.store.append('metricReadings', Object.assign({ sessionLogId: log.id }, r)));

    // Throws feed Pitch Smart via an idempotent sourceRef-tagged workload log.
    if (showThrows && throwsN != null && throwsN > 0) {
      CT.store.append('workloadLogs', {
        playerId: player.id,
        date,
        type: 'practice',
        pitches: throwsN,
        outs: 0,
        rpe,
        sourceRef: { kind: 'session', id: log.id },
        notes: program ? `${program.name} session` : 'Lesson',
      });
    }

    if (lesson) CT.store.updateSettings({ lessonFocusDefault: focus });

    warnings.forEach((w) => toast.show(w));
    haptics.impactMedium();
    toast.show(
      lesson
        ? `Lesson logged${readings.length ? ` · ${readings.length} reading${readings.length === 1 ? '' : 's'}` : ''}`
        : 'Session logged',
    );
    router.back();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.grabber} />
      <Text style={[type.h3, { color: color.ink.hi }]}>{lesson ? 'Log lesson' : 'Log session'}</Text>
      <Text style={[type.label, { color: color.ink.secondary, marginTop: 2, marginBottom: space.x3 }]}>
        {program ? (
          <Num mono style={{ ...type.label, color: color.ink.secondary }}>
            {`${program.name} · Wk ${wk + 1}/${program.weeks} — ${player.name}`}
          </Num>
        ) : (
          `Lesson · ${player.name}`
        )}
      </Text>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.x4 }}>
        {pickPlayer ? (
          <View style={{ marginBottom: space.x3 }}>
            <SectionLabel>Player</SectionLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.x2 }}>
              {players.map((p: any) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    haptics.selection();
                    setPlayerId(p.id);
                    setQn({});
                  }}
                  style={[styles.playerChip, p.id === playerId && { backgroundColor: color.accent.soft, borderColor: color.accent.text }]}>
                  <Avatar name={p.name} size={24} />
                  <Text
                    style={[
                      type.sm,
                      { color: p.id === playerId ? color.accent.text : color.ink.body, fontFamily: font.sansMedium },
                    ]}>
                    {p.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />

        {lesson ? (
          <View style={{ marginBottom: space.x3 }}>
            <SectionLabel>Focus</SectionLabel>
            <View style={styles.chipRow}>
              {CT.model.SESSION_FOCUS.map((f: string) => (
                <Chip
                  key={f}
                  label={CT.model.SESSION_FOCUS_LABELS[f] || f}
                  active={focus === f}
                  onPress={() => {
                    haptics.selection();
                    setFocus(f);
                  }}
                  compact
                />
              ))}
            </View>
          </View>
        ) : null}

        {day && day.items && day.items.length ? (
          <View style={{ marginBottom: space.x3 }}>
            <SectionLabel>Plan for this day</SectionLabel>
            {day.items.map((it: any) => {
              const on = !!itemChecks[it.id];
              return (
                <Pressable
                  key={it.id}
                  onPress={() => {
                    haptics.impactLight();
                    setItemChecks((prev) => ({ ...prev, [it.id]: !prev[it.id] }));
                  }}
                  style={styles.checkRow}>
                  <View style={[styles.checkbox, on && { backgroundColor: color.accent.text, borderColor: color.accent.text }]}>
                    {on ? <Text style={{ color: '#FFF', fontSize: 12, fontFamily: font.sansBold }}>✓</Text> : null}
                  </View>
                  <Text style={[type.sm, { color: color.ink.body, flex: 1 }]}>
                    {it.kind === 'drill' ? drillLabel(it) : it.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* drills picker */}
        {drillLib.length ? (
          <View style={{ marginBottom: space.x3 }}>
            <Pressable onPress={() => setDrillsOpen((o) => !o)} style={styles.disclosure}>
              <Text style={[type.sm, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>
                {lesson ? 'Drills worked (from library)' : 'Extra drills (beyond the plan)'}
              </Text>
              {drillsOpen ? (
                <ChevronUp size={16} color={color.accent.text} strokeWidth={1.75} />
              ) : (
                <ChevronDown size={16} color={color.accent.text} strokeWidth={1.75} />
              )}
            </Pressable>
            {drillsOpen ? (
              <View style={styles.drillBox}>
                {drillCats.map((cat) => {
                  const rows = drillLib.filter((dr) => dr.category === cat);
                  if (!rows.length) return null;
                  return (
                    <View key={cat}>
                      <Text style={[type.eyebrow, { color: color.ink.muted, marginTop: space.x2, marginBottom: space.x1 }]}>
                        {CT.model.DRILL_CATEGORY_LABELS[cat] || cat}
                      </Text>
                      <View style={styles.chipRow}>
                        {rows.map((dr) => (
                          <Chip
                            key={dr.id}
                            label={dr.name}
                            active={!!extraDrills[dr.id]}
                            onPress={() => setExtraDrills((prev) => ({ ...prev, [dr.id]: !prev[dr.id] }))}
                            compact
                          />
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* quick numbers (lesson) */}
        {lesson ? (
          <View style={{ marginBottom: space.x3 }}>
            <Pressable onPress={() => setQnOpen((o) => !o)} style={styles.disclosure}>
              <Text style={[type.sm, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Quick numbers</Text>
              {qnOpen ? (
                <ChevronUp size={16} color={color.accent.text} strokeWidth={1.75} />
              ) : (
                <ChevronDown size={16} color={color.accent.text} strokeWidth={1.75} />
              )}
            </Pressable>
            {qnOpen ? (
              quickSpecs.length ? (
                <View style={{ marginTop: space.x2 }}>
                  {quickSpecs.map((s: any) => {
                    const m = CT.model.metric(s.key);
                    return (
                      <Field
                        key={s.key}
                        label={`${m.label} (${m.unit})`}
                        value={qn[s.key] || ''}
                        onChangeText={(t) => setQn((prev) => ({ ...prev, [s.key]: t }))}
                        keyboardType="decimal-pad"
                        placeholder="optional"
                      />
                    );
                  })}
                  {quickSpecs.some((s: any) => s.basePath) ? (
                    <View style={{ marginBottom: space.x2 }}>
                      <SectionLabel>Base path</SectionLabel>
                      <View style={styles.chipRow}>
                        {derive.BASE_PATHS.map((b: any) => (
                          <Chip key={b.value} label={b.label} active={basePath === b.value} onPress={() => setBasePath(b.value)} compact />
                        ))}
                      </View>
                    </View>
                  ) : null}
                  <Text style={[type.label, { color: color.ink.muted }]}>
                    Saved as real readings — they show up in trends and tool grades.
                  </Text>
                </View>
              ) : (
                <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
                  No quick numbers for this focus{focus === 'fielding' ? ' (pop time is catchers-only)' : ''} — capture the
                  work in notes, or run a full assessment.
                </Text>
              )
            ) : null}
          </View>
        ) : null}

        {/* throws + LIVE Pitch Smart readout */}
        {showThrows ? (
          <View style={{ marginBottom: space.x3 }}>
            <Field
              label="Throws (count)"
              value={throwsStr}
              onChangeText={setThrowsStr}
              keyboardType="number-pad"
              placeholder="0"
            />
            {readout ? (
              <View
                style={[
                  styles.psCard,
                  {
                    backgroundColor: readout.tone === 'danger' ? color.danger.soft : color.ok.soft,
                    borderColor: readout.tone === 'danger' ? color.danger.border : color.ok.border,
                  },
                ]}>
                {readout.tone === 'danger' ? (
                  <ShieldAlert size={18} color={color.danger.text} strokeWidth={1.75} />
                ) : (
                  <ShieldCheck size={18} color={color.ok.text} strokeWidth={1.75} />
                )}
                <Text
                  style={[
                    type.label,
                    { flex: 1, color: readout.tone === 'danger' ? color.danger.text : color.ok.text },
                  ]}>
                  {readout.text}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* RPE 1-10 */}
        <View style={{ marginBottom: space.x3 }}>
          <SectionLabel>Effort (RPE 1–10)</SectionLabel>
          <View style={styles.chipRow}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <Chip
                key={n}
                label={String(n)}
                active={rpe === n}
                onPress={() => {
                  haptics.selection();
                  setRpe(rpe === n ? null : n);
                }}
                compact
              />
            ))}
          </View>
        </View>

        {/* coach rating delta */}
        <View style={{ marginBottom: space.x3 }}>
          <SectionLabel>Coach rating change</SectionLabel>
          <View style={styles.chipRow}>
            {[-2, -1, 0, 1, 2].map((n) => (
              <Chip
                key={n}
                label={n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'}
                active={ratingDelta === n}
                onPress={() => {
                  haptics.selection();
                  setRatingDelta(ratingDelta === n ? null : n);
                }}
                compact
              />
            ))}
          </View>
        </View>

        <Field
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="What you worked on, cues, what to repeat next time…"
        />
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (hardBlocked) {
            haptics.error();
            toast.show('Blocked by Pitch Smart — clear the arm or zero the throws.');
            return;
          }
          onSave();
        }}
        style={({ pressed }) => [
          styles.cta,
          {
            backgroundColor: hardBlocked ? color.danger.fill : pressed ? color.accent.pressed : color.accent.text,
            opacity: hardBlocked ? 0.9 : 1,
          },
        ]}>
        <Text style={[type.h4, { color: '#FFFFFF' }]}>
          {hardBlocked ? 'Blocked — arm not cleared' : lesson ? 'Log lesson' : 'Log session'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: color.surface.card,
    paddingHorizontal: space.x5,
    paddingTop: space.x2,
    paddingBottom: space.x6,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: color.border.strong,
    marginBottom: space.x4,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.x2 },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    minHeight: touch.min,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border.subtle,
    backgroundColor: color.surface.chip,
  },
  checkRow: {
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
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    minHeight: touch.min,
  },
  drillBox: {
    backgroundColor: color.bg.sunken,
    borderRadius: radius.control,
    padding: space.x3,
  },
  psCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    borderWidth: 1,
    borderRadius: radius.control,
    padding: space.x3,
    marginTop: -space.x1,
  },
  cta: {
    height: touch.cta,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
