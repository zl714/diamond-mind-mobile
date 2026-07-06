/* generate/[playerId] — the program GENERATOR wizard (web program-wizard.js
   parity). 4 steps + a sanctioned reveal: goal (recommend() + eligibility
   locks/substitutes) → schedule & gates (Pitch Smart preflight, in-season,
   confirmations) → pure preview (generate(), no writes; audit() badge) →
   create & reveal (commit(); DiamondRing 120 sweep + why-line + staggered
   week cascade). generatorMeta.rulesVersion is stamped by the core engine —
   this screen only orchestrates it. */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Lock, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DiamondRing } from '@/components/DiamondRing';
import { Btn, Card, Chip, Eyebrow, Field, Num, PillBadge } from '@/components/kit';
import { Staggered, WeekGrid } from '@/components/stage3-kit';
import { useToast } from '@/components/Toast';
import * as haptics from '@/lib/haptics';
import dP from '@/lib/derive-programs';
import CT from '@/core';
import { color, font, radius, space, touch, type } from '@/lib/theme';

const DOMAIN_LABEL: Record<string, string> = { throwing: 'Throwing', hitting: 'Hitting', strength: 'Strength' };

export default function GeneratorWizard() {
  const { playerId } = useLocalSearchParams<{ playerId: string }>();
  const toast = useToast();
  const player = CT.store.getPlayer(playerId);

  const [step, setStep] = useState(1);
  const [goalId, setGoalId] = useState<string | null>(null);
  const [inSeason, setInSeason] = useState(false);
  const [longLayoff, setLongLayoff] = useState(false);
  const [injury, setInjury] = useState(false);
  const [startDate, setStartDate] = useState(CT.todayISO());
  const [confirmations, setConfirmations] = useState<Record<string, boolean>>({});
  const [plan, setPlan] = useState<any>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [committed, setCommitted] = useState<any>(null);

  const rec = useMemo(() => (player ? CT.generator.recommend(player) : null), [player?.id]);

  if (!player) {
    return (
      <View style={styles.wrap}>
        <Text style={[type.h3, { color: color.ink.hi }]}>Player not found</Text>
        <Btn label="Close" onPress={() => router.back()} style={{ marginTop: space.x5 }} />
      </View>
    );
  }

  const goal = goalId ? CT.generatorData.GOALS.find((g: any) => g.id === goalId) : null;
  const elig = goal ? CT.generator.eligibility(player, goalId, { inSeason, injury }) : null;
  const preflight = goal ? dP.minStartDate(player, goal) : null;

  const confirmed = (key: string, preChecked: boolean) => (key in confirmations ? confirmations[key] : preChecked);

  // Web clamps the typed start date up to the Pitch-Smart-derived minimum
  // (on render AND on input change) with a toast — mirror that here so the
  // visible field never contradicts the "Start blocked" card next to it.
  useEffect(() => {
    if (preflight && startDate < preflight.date) {
      setStartDate(preflight.date);
      toast.show(`Pitch Smart: earliest eligible start is ${CT.formatDate(preflight.date)}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preflight?.date, goalId]);

  const runPreview = () => {
    if (!goalId) return;
    const res = CT.generator.generate(player, {
      goalId,
      startDate,
      inSeason,
      longLayoff,
      injury,
      confirmations: (elig?.confirms || []).reduce((acc: any, c: any) => ({ ...acc, [c.key]: confirmed(c.key, c.preChecked) }), {}),
    });
    if (!res.ok) {
      setPlan(null);
      setPlanError(res.reason || 'Could not build a plan.');
      haptics.error();
      return;
    }
    setPlanError(null);
    setPlan(res);
  };

  const onCreate = () => {
    if (!plan) return;
    const result = CT.generator.commit(player, plan);
    setCommitted(result);
    haptics.success();
    setStep(4);
  };

  // Web's to-step3 button stays disabled until every confirmation (including
  // any pre-checked "on file" ones the coach might have unchecked) is on —
  // mirror that gate here instead of only surfacing "Blocked: ..." a screen
  // later on the pure preview step.
  const allConfirmed = !elig?.confirms?.length || elig.confirms.every((c: any) => confirmed(c.key, c.preChecked));

  const groups = plan ? dP.weekGroups(plan.program, plan.assignment.daysOfWeek) : [];
  const auditViolations = plan ? CT.generator.audit(plan) : [];
  const revealPct = plan ? dP.revealPct(plan) : null;

  return (
    <>
      <Stack.Screen
        options={{
          title: `Generate — ${player.name}`,
          headerLeft: () =>
            step < 4 ? (
              <Pressable hitSlop={8} onPress={() => router.back()}>
                <X size={22} color={color.ink.secondary} strokeWidth={1.75} />
              </Pressable>
            ) : undefined,
        }}
      />
      <View style={{ flex: 1 }}>
        <View style={styles.dots}>
          {[1, 2, 3, 4].map((n) => (
            <View key={n} style={[styles.dot, n <= step && { backgroundColor: color.accent.text }]} />
          ))}
        </View>

        {/* STEP 1 — goal */}
        {step === 1 ? (
          <ScrollView contentContainerStyle={styles.wrap}>
            {rec ? (
              <Card style={{ backgroundColor: color.accent.wash, borderColor: color.accent.soft }}>
                <Eyebrow>Recommended</Eyebrow>
                {(['throwing', 'hitting', 'strength'] as const).map((dom) => (
                  <Text key={dom} style={[type.sm, { color: color.ink.body, marginTop: space.x1 }]}>
                    <Text style={{ fontFamily: font.sansSemiBold }}>{DOMAIN_LABEL[dom]}: </Text>
                    {CT.generatorData.GOALS.find((g: any) => g.id === (rec as any)[dom])?.label} — {(rec as any).reasons[dom]}
                  </Text>
                ))}
              </Card>
            ) : null}

            {(['throwing', 'hitting', 'strength'] as const).map((dom) => (
              <View key={dom} style={{ marginTop: space.x4 }}>
                <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>{DOMAIN_LABEL[dom]}</Text>
                {CT.generatorData.GOALS.filter((g: any) => g.domain === dom).map((g: any) => {
                  const e = CT.generator.eligibility(player, g.id, { inSeason });
                  const locked = e.status === 'locked';
                  const recommended = (rec as any)?.[dom] === g.id;
                  return (
                    <Pressable
                      key={g.id}
                      disabled={locked}
                      onPress={() => {
                        haptics.selection();
                        setGoalId(g.id);
                      }}
                      style={[
                        styles.goalCard,
                        goalId === g.id && { borderColor: color.accent.text, backgroundColor: color.accent.wash },
                        locked && { opacity: 0.55 },
                      ]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2 }}>
                        <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold, flex: 1 }]}>{g.label}</Text>
                        {recommended ? <PillBadge label="Recommended" tone="accent" /> : null}
                        {locked ? <Lock size={16} color={color.ink.muted} strokeWidth={1.75} /> : null}
                      </View>
                      <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>{g.blurb}</Text>
                      {locked ? (
                        <Text style={[type.label, { color: color.danger.text, marginTop: space.x2 }]}>{e.reason}</Text>
                      ) : null}
                      {locked && e.substituteGoalId ? (
                        <Pressable
                          onPress={() => {
                            haptics.selection();
                            setGoalId(e.substituteGoalId);
                          }}
                          style={{ marginTop: space.x1 }}>
                          <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>
                            Use "{e.substituteLabel}" instead →
                          </Text>
                        </Pressable>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        ) : null}

        {/* STEP 2 — schedule & gates */}
        {step === 2 && goal && elig ? (
          elig.status !== 'ok' ? (
            // Mirror web step2Html's early return: an ineligible goal (e.g.
            // in-season max-intent throwing) hides the whole schedule form
            // and shows only the lock reason + a way out — never a fillable
            // "Continue" screen the coach can advance past.
            <ScrollView contentContainerStyle={styles.wrap}>
              <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>{goal.label}</Text>
              <Card style={{ backgroundColor: color.danger.soft, borderColor: color.danger.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.x2 }}>
                  <Lock size={18} color={color.danger.text} strokeWidth={1.75} />
                  <Text style={[type.sm, { color: color.danger.text, flex: 1 }]}>{elig.reason}</Text>
                </View>
                {elig.substituteGoalId ? (
                  <Pressable
                    onPress={() => {
                      haptics.selection();
                      setGoalId(elig.substituteGoalId);
                    }}
                    style={{ marginTop: space.x3 }}>
                    <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>
                      Switch to "{elig.substituteLabel}" instead →
                    </Text>
                  </Pressable>
                ) : null}
                {inSeason ? (
                  <>
                    <Text style={[type.label, { color: color.ink.muted, marginTop: space.x3 }]}>
                      This goal is off-season only — turn the in-season toggle off, or pick a maintenance goal.
                    </Text>
                    <Pressable
                      onPress={() => {
                        haptics.selection();
                        setInSeason(false);
                      }}
                      style={styles.confirmRow}>
                      <View style={styles.checkbox}>
                        <Text style={{ color: 'transparent', fontSize: 12 }}>✓</Text>
                      </View>
                      <Text style={[type.sm, { color: color.ink.body, flex: 1 }]}>Player is not in-season right now</Text>
                    </Pressable>
                  </>
                ) : null}
              </Card>
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.wrap}>
              <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>{goal.label}</Text>
              <Field label="Start date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} keyboardType="numbers-and-punctuation" />

              <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>In-season</Text>
              <View style={{ flexDirection: 'row', gap: space.x2, marginBottom: space.x3 }}>
                <Chip label="Off-season" active={!inSeason} compact onPress={() => setInSeason(false)} />
                <Chip label="In-season" active={inSeason} compact onPress={() => setInSeason(true)} />
              </View>
              <Text style={[type.label, { color: color.ink.muted, marginBottom: space.x3 }]}>
                {dP.inSeasonHint(goal)}
              </Text>

              {goal.id === 'thr-rfs' ? (
                <>
                  <View style={{ flexDirection: 'row', gap: space.x2, marginBottom: space.x3 }}>
                    <Chip label="4+ week layoff" active={longLayoff} compact onPress={() => setLongLayoff((v) => !v)} />
                    <Chip label="Active injury" active={injury} compact onPress={() => setInjury((v) => !v)} />
                  </View>
                </>
              ) : null}

              {preflight ? (
                <Card style={{ backgroundColor: color.danger.soft, borderColor: color.danger.border, marginBottom: space.x3 }}>
                  <Text style={[type.sm, { color: color.danger.text, fontFamily: font.sansSemiBold }]}>
                    Start blocked — eligible {CT.formatDate(preflight.date)}
                  </Text>
                  <Text style={[type.label, { color: color.danger.text, marginTop: space.x1 }]}>{preflight.why}</Text>
                </Card>
              ) : null}

              {elig.warnings?.length ? (
                <Card style={{ backgroundColor: color.warn.soft, borderColor: color.warn.border, marginBottom: space.x3 }}>
                  {elig.warnings.map((w: string, i: number) => (
                    <Text key={i} style={[type.sm, { color: color.warn.text }]}>
                      {w}
                    </Text>
                  ))}
                </Card>
              ) : null}

              {elig.confirms?.length ? (
                <>
                  <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>Confirm before continuing</Text>
                  {elig.confirms.map((c: any) => {
                    const isChecked = confirmed(c.key, c.preChecked);
                    return (
                      <Pressable
                        key={c.key}
                        onPress={() => {
                          haptics.selection();
                          setConfirmations((prev) => ({ ...prev, [c.key]: !isChecked }));
                        }}
                        style={styles.confirmRow}>
                        <View style={[styles.checkbox, isChecked && { backgroundColor: color.accent.text, borderColor: color.accent.text }]}>
                          {isChecked ? <Text style={{ color: '#FFF', fontSize: 12 }}>✓</Text> : null}
                        </View>
                        <Text style={[type.sm, { color: color.ink.body, flex: 1 }]}>
                          {c.label}
                          {c.preChecked ? <Text style={{ color: color.ink.muted }}> (on file)</Text> : null}
                        </Text>
                      </Pressable>
                    );
                  })}
                </>
              ) : null}
            </ScrollView>
          )
        ) : null}

        {/* STEP 3 — preview */}
        {step === 3 ? (
          <ScrollView contentContainerStyle={styles.wrap}>
            {planError ? (
              <Card style={{ backgroundColor: color.danger.soft, borderColor: color.danger.border }}>
                <Text style={[type.sm, { color: color.danger.text, fontFamily: font.sansSemiBold }]}>Blocked</Text>
                <Text style={[type.sm, { color: color.danger.text, marginTop: space.x1 }]}>{planError}</Text>
              </Card>
            ) : plan ? (
              <>
                <Card style={{ backgroundColor: color.accent.wash, borderColor: color.accent.soft }}>
                  <Text style={[type.sm, { color: color.ink.body }]}>{plan.why}</Text>
                </Card>
                {plan.warnings?.length ? (
                  <Card style={{ backgroundColor: color.warn.soft, borderColor: color.warn.border }}>
                    {plan.warnings.map((w: string, i: number) => (
                      <Text key={i} style={[type.label, { color: color.warn.text }]}>
                        {w}
                      </Text>
                    ))}
                  </Card>
                ) : null}
                <Card style={{ backgroundColor: auditViolations.length ? color.danger.soft : color.ok.soft, borderColor: auditViolations.length ? color.danger.border : color.ok.border }}>
                  <Text style={[type.sm, { color: auditViolations.length ? color.danger.text : color.ok.text, fontFamily: font.sansSemiBold }]}>
                    {auditViolations.length ? `${auditViolations.length} safety check(s) failed` : 'All safety checks passed'}
                  </Text>
                  {auditViolations.map((v: string, i: number) => (
                    <Text key={i} style={[type.label, { color: color.danger.text, marginTop: space.x1 }]}>
                      {v}
                    </Text>
                  ))}
                </Card>
                <Text style={[type.h4, { color: color.ink.hi, marginTop: space.x2 }]}>{plan.program.name}</Text>
                <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x2 }]}>
                  {plan.program.weeks}w × {plan.program.daysPerWeek}d · starts {CT.formatDate(plan.assignment.startDate)}
                </Text>
                <WeekGrid groups={groups} openIndex={0} />
              </>
            ) : null}
          </ScrollView>
        ) : null}

        {/* STEP 4 — create & reveal */}
        {step === 4 && committed ? (
          <ScrollView contentContainerStyle={[styles.wrap, { alignItems: 'center' }]}>
            <View style={{ marginTop: space.x6, marginBottom: space.x4 }}>
              <DiamondRing
                size={120}
                pct={revealPct ? revealPct.pct : 0}
                valueText={revealPct ? `${Math.round(revealPct.pct)}` : 'Ready'}
                eyebrow={revealPct ? revealPct.label : 'Program created'}
                mode={revealPct ? 'savant' : 'semantic'}
                tone="ok"
              />
            </View>
            <Text style={[type.h3, { color: color.ink.hi, textAlign: 'center' }]}>{committed.program.name}</Text>
            <Text style={[type.sm, { color: color.ink.secondary, textAlign: 'center', marginTop: space.x2, paddingHorizontal: space.x4 }]}>
              {plan?.why}
            </Text>
            <View style={{ width: '100%', marginTop: space.x5 }}>
              {groups.map((g: any, i: number) => (
                <Staggered key={i} index={i}>
                  <View style={styles.revealWeek}>
                    <Text style={[type.data, { color: color.ink.hi }]}>{g.to > g.from ? `Weeks ${g.from + 1}–${g.to + 1}` : `Week ${g.from + 1}`}</Text>
                    <Text style={[type.label, { color: color.ink.secondary }]}>{g.days.length} day pattern</Text>
                  </View>
                </Staggered>
              ))}
            </View>
          </ScrollView>
        ) : null}

        {/* footer */}
        {step < 4 ? (
          <View style={styles.footer}>
            {step > 1 ? (
              <Pressable onPress={() => setStep(step - 1)} style={styles.backBtn}>
                <Text style={[type.h4, { color: color.ink.strong }]}>Back</Text>
              </Pressable>
            ) : null}
            <View style={{ flex: 1 }}>
              <Btn
                label={step === 3 ? 'Create & assign' : 'Continue'}
                disabled={
                  (step === 1 && (!goalId || elig?.status === 'locked')) ||
                  (step === 2 && (!elig || elig.status !== 'ok' || !allConfirmed)) ||
                  (step === 3 && (!!planError || !plan))
                }
                onPress={() => {
                  if (step === 1) {
                    haptics.selection();
                    setStep(2);
                  } else if (step === 2) {
                    haptics.selection();
                    setStep(3);
                    setTimeout(runPreview, 0);
                  } else if (step === 3) {
                    onCreate();
                  }
                }}
              />
            </View>
          </View>
        ) : (
          <View style={styles.footer}>
            <Pressable onPress={() => router.back()} style={styles.backBtn}>
              <Text style={[type.h4, { color: color.ink.strong }]}>Done</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Btn label="View program" onPress={() => router.replace(`/program/${committed.program.id}`)} />
            </View>
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, paddingBottom: space.x10 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.x2, paddingTop: space.x2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.track },
  goalCard: {
    borderWidth: 1,
    borderColor: color.border.subtle,
    borderRadius: radius.card,
    backgroundColor: color.surface.card,
    padding: space.x3,
    marginBottom: space.x2,
  },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: space.x3, minHeight: touch.field },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.chip,
    borderWidth: 1.5,
    borderColor: color.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revealWeek: {
    paddingVertical: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    padding: space.x4,
    borderTopWidth: 1,
    borderTopColor: color.border.divider,
    backgroundColor: color.surface.card,
  },
  backBtn: {
    height: touch.cta,
    paddingHorizontal: space.x4,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface.chip,
  },
});
