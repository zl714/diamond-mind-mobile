/* assess/new — 3-step assessment wizard (web views/assess.js wizard parity).
   S1: player (locked if ?pid) + module toggles (assessPreset default) + type.
   S2: per-module numeric entry with a LIVE percentile preview per field
   (benchmarks.percentileFor at the player's current band). Speed module picks
   30/60-yard (band-defaulted); fielding is catcher-only (pop time + base);
   body captures height/weight. S3: review → Save → replace to the receipt. */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Btn, Chip, Field, Num } from '@/components/kit';
import { PctCapsule } from '@/components/stage3-kit';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import da from '@/lib/derive-assess';
import * as haptics from '@/lib/haptics';
import { color, font, radius, space, touch, type } from '@/lib/theme';

const TYPE_OPTS = da.SESSION_TYPES as { value: string; label: string }[];

function PreviewLine({ player, mkey, raw }: { player: any; mkey: string; raw: string }) {
  const prev = da.previewFor(player, mkey, raw);
  if (prev.state === 'empty') {
    return (
      <Text style={[type.label, { color: color.ink.muted, marginTop: -space.x2, marginBottom: space.x3 }]}>
        {prev.hasBench ? `No benchmark for ${prev.band || 'this band'} yet` : 'No age-band benchmark for this metric — trend vs. self'}
      </Text>
    );
  }
  if (prev.state === 'range') {
    return (
      <Text style={[type.label, { color: color.danger.text, marginTop: -space.x2, marginBottom: space.x3 }]}>
        Outside plausible range ({prev.min}–{prev.max}{prev.unit ? ` ${prev.unit}` : ''}).
      </Text>
    );
  }
  if (prev.state === 'trend') {
    return (
      <Text style={[type.label, { color: color.ink.muted, marginTop: -space.x2, marginBottom: space.x3 }]}>
        No benchmark for {prev.band || 'this band'} — trend vs. self.
      </Text>
    );
  }
  return (
    <View style={{ marginTop: -space.x2, marginBottom: space.x3 }}>
      <PctCapsule pct={prev.pct} band={prev.band} />
    </View>
  );
}

export default function AssessWizard() {
  const params = useLocalSearchParams<{ pid?: string }>();
  const toast = useToast();
  const players = CT.store.getPlayers();
  const [wiz, setWiz] = useState<any>(() => da.newWiz(params.pid));
  const [step, setStep] = useState(1);
  const player = CT.store.getPlayer(wiz.playerId);

  const patch = (p: any) => setWiz((w: any) => ({ ...w, ...p }));
  const activeModules = CT.model.ASSESS_MODULES.filter(
    (m: any) => wiz.modules[m.id] && (!m.catchersOnly || (player && CT.model.isCatcher(player))),
  );

  if (!players.length) {
    return (
      <View style={styles.wrap}>
        <Text style={[type.h3, { color: color.ink.hi }]}>Add a player first</Text>
        <Text style={[type.body, { color: color.ink.secondary, marginTop: space.x2 }]}>
          The roster is empty — add a player before running an assessment.
        </Text>
        <Btn label="Add player" onPress={() => router.replace('/player-form')} style={{ marginTop: space.x5 }} />
      </View>
    );
  }

  const onSave = () => {
    const res = da.saveAssessment(wiz);
    if (!res.ok) {
      haptics.error();
      toast.show(res.error);
      return;
    }
    haptics.impactMedium();
    toast.show(`Saved · ${CT.plural(res.readings, 'reading')}`);
    router.replace(`/assess/${res.session.id}`);
  };

  const speedKey = da.defaultSpeedKey(player, wiz.speedKey);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'New assessment',
          headerLeft: () => (
            <Pressable hitSlop={8} onPress={() => router.back()}>
              <X size={22} color={color.ink.secondary} strokeWidth={1.75} />
            </Pressable>
          ),
        }}
      />
      <View style={{ flex: 1 }}>
        <View style={styles.dots}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={[styles.dot, n <= step && { backgroundColor: color.accent.text }]} />
          ))}
        </View>
        <ScrollView contentContainerStyle={styles.wrap}>
          {step === 1 ? (
            <>
              <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>Player</Text>
              {params.pid ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2, marginBottom: space.x4 }}>
                  <Avatar name={player?.name || '?'} />
                  <Text style={[type.body, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{player?.name}</Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x4 }}>
                  {players.map((p: any) => (
                    <Chip
                      key={p.id}
                      label={p.name}
                      active={wiz.playerId === p.id}
                      onPress={() => {
                        haptics.selection();
                        patch({ playerId: p.id });
                      }}
                    />
                  ))}
                </View>
              )}

              <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>Session type</Text>
              <View style={{ flexDirection: 'row', gap: space.x2, marginBottom: space.x4 }}>
                {TYPE_OPTS.map((t) => (
                  <Chip
                    key={t.value}
                    label={t.label}
                    active={wiz.type === t.value}
                    onPress={() => {
                      haptics.selection();
                      patch({ type: t.value });
                    }}
                    compact
                  />
                ))}
              </View>

              <Field label="Date (YYYY-MM-DD)" value={wiz.date} onChangeText={(v) => patch({ date: v })} keyboardType="numbers-and-punctuation" />

              <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x1 }]}>Modules</Text>
              <Text style={[type.label, { color: color.ink.muted, marginBottom: space.x2 }]}>
                Pick what you're measuring today — this becomes next time's default.
              </Text>
              <View style={{ gap: space.x2 }}>
                {CT.model.ASSESS_MODULES.filter((m: any) => !m.catchersOnly || (player && CT.model.isCatcher(player))).map(
                  (m: any) => (
                    <Pressable
                      key={m.id}
                      onPress={() => {
                        haptics.selection();
                        patch({ modules: { ...wiz.modules, [m.id]: !wiz.modules[m.id] } });
                      }}
                      style={[styles.moduleRow, wiz.modules[m.id] && { borderColor: color.accent.text, backgroundColor: color.accent.wash }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{m.label}</Text>
                        <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>{m.blurb}</Text>
                      </View>
                      <View style={[styles.checkbox, wiz.modules[m.id] && { backgroundColor: color.accent.text, borderColor: color.accent.text }]}>
                        {wiz.modules[m.id] ? <Text style={{ color: '#FFF', fontSize: 12 }}>✓</Text> : null}
                      </View>
                    </Pressable>
                  ),
                )}
              </View>
            </>
          ) : null}

          {step === 2 ? (
            <>
              {!activeModules.length ? (
                <Text style={[type.body, { color: color.ink.secondary }]}>No modules picked — go back and choose at least one.</Text>
              ) : null}
              {activeModules.map((m: any) => (
                <View key={m.id} style={{ marginBottom: space.x5 }}>
                  <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>{m.label}</Text>

                  {m.id === 'speed' ? (
                    <>
                      <View style={{ flexDirection: 'row', gap: space.x2, marginBottom: space.x2 }}>
                        <Chip
                          label="60-yard"
                          active={speedKey === 'sixtyYard'}
                          compact
                          onPress={() => {
                            haptics.selection();
                            patch({ speedKey: 'sixtyYard' });
                          }}
                        />
                        <Chip
                          label="30-yard"
                          active={speedKey === 'thirtyYard'}
                          compact
                          onPress={() => {
                            haptics.selection();
                            patch({ speedKey: 'thirtyYard' });
                          }}
                        />
                      </View>
                      <Field
                        label={`${CT.model.metric(speedKey).label} (${CT.model.metric(speedKey).unit})`}
                        value={wiz.values[speedKey] || ''}
                        onChangeText={(v) => patch({ values: { ...wiz.values, [speedKey]: v } })}
                        keyboardType="decimal-pad"
                      />
                      <PreviewLine player={player} mkey={speedKey} raw={wiz.values[speedKey] || ''} />
                      <Field
                        label="Home-to-First (sec)"
                        value={wiz.values.homeToFirst || ''}
                        onChangeText={(v) => patch({ values: { ...wiz.values, homeToFirst: v } })}
                        keyboardType="decimal-pad"
                      />
                      <PreviewLine player={player} mkey="homeToFirst" raw={wiz.values.homeToFirst || ''} />
                    </>
                  ) : m.id === 'fielding' ? (
                    <>
                      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Base path</Text>
                      <View style={{ flexDirection: 'row', gap: space.x2, marginBottom: space.x2 }}>
                        {['60', '70', '80', '90'].map((bp) => (
                          <Chip
                            key={bp}
                            label={bp}
                            compact
                            active={String(wiz.basePath) === bp}
                            onPress={() => {
                              haptics.selection();
                              patch({ basePath: bp });
                            }}
                          />
                        ))}
                      </View>
                      <Field
                        label="Catcher Pop Time (sec)"
                        value={wiz.values.popTime || ''}
                        onChangeText={(v) => patch({ values: { ...wiz.values, popTime: v } })}
                        keyboardType="decimal-pad"
                      />
                      <PreviewLine player={player} mkey="popTime" raw={wiz.values.popTime || ''} />
                      <Field
                        label="Fielding notes"
                        value={wiz.moduleNotes.fielding || ''}
                        onChangeText={(v) => patch({ moduleNotes: { ...wiz.moduleNotes, fielding: v } })}
                        multiline
                      />
                    </>
                  ) : m.id === 'body' ? (
                    <>
                      <Field
                        label="Height (in)"
                        value={wiz.heightIn}
                        onChangeText={(v) => patch({ heightIn: v })}
                        keyboardType="decimal-pad"
                      />
                      <Field
                        label="Weight (lb)"
                        value={wiz.weightLb}
                        onChangeText={(v) => patch({ weightLb: v })}
                        keyboardType="decimal-pad"
                      />
                    </>
                  ) : (
                    <>
                      {m.metrics.map((key: string) => {
                        const mm = CT.model.metric(key);
                        return (
                          <View key={key}>
                            <Field
                              label={`${mm.label} (${mm.unit})`}
                              value={wiz.values[key] || ''}
                              onChangeText={(v) => patch({ values: { ...wiz.values, [key]: v } })}
                              keyboardType="decimal-pad"
                            />
                            <PreviewLine player={player} mkey={key} raw={wiz.values[key] || ''} />
                          </View>
                        );
                      })}
                      {m.notes ? (
                        <Field
                          label={`${m.label} notes`}
                          value={wiz.moduleNotes[m.id] || ''}
                          onChangeText={(v) => patch({ moduleNotes: { ...wiz.moduleNotes, [m.id]: v } })}
                          multiline
                        />
                      ) : null}
                    </>
                  )}
                </View>
              ))}
            </>
          ) : null}

          {step === 3 ? (
            <>
              <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x3 }]}>Review</Text>
              <View style={styles.reviewRow}>
                <Text style={[type.sm, { color: color.ink.secondary }]}>Player</Text>
                <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{player?.name}</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={[type.sm, { color: color.ink.secondary }]}>Date</Text>
                <Num style={{ ...type.sm, color: color.ink.hi }}>{wiz.date}</Num>
              </View>
              <View style={styles.reviewRow}>
                <Text style={[type.sm, { color: color.ink.secondary }]}>Type</Text>
                <Text style={[type.sm, { color: color.ink.hi }]}>{TYPE_OPTS.find((t) => t.value === wiz.type)?.label}</Text>
              </View>
              {activeModules.map((m: any) => {
                const keys =
                  m.id === 'speed' ? [speedKey, 'homeToFirst'] : m.id === 'fielding' ? ['popTime'] : m.id === 'body' ? [] : m.metrics;
                const filled = keys.filter((k: string) => wiz.values[k] != null && wiz.values[k] !== '');
                return (
                  <View key={m.id} style={{ marginTop: space.x3 }}>
                    <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{m.label}</Text>
                    {m.id === 'body' ? (
                      <Text style={[type.label, { color: color.ink.secondary }]}>
                        {wiz.heightIn ? `Height ${wiz.heightIn} in` : ''} {wiz.weightLb ? `· Weight ${wiz.weightLb} lb` : ''}
                        {!wiz.heightIn && !wiz.weightLb ? 'Not measured' : ''}
                      </Text>
                    ) : filled.length ? (
                      filled.map((k: string) => (
                        <Text key={k} style={[type.label, { color: color.ink.secondary }]}>
                          {CT.model.metric(k).label}: {wiz.values[k]} {CT.model.metric(k).unit}
                        </Text>
                      ))
                    ) : (
                      <Text style={[type.label, { color: color.ink.muted }]}>Not measured</Text>
                    )}
                  </View>
                );
              })}
            </>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          {step > 1 ? (
            <Pressable onPress={() => setStep(step - 1)} style={styles.backBtn}>
              <Text style={[type.h4, { color: color.ink.strong }]}>Back</Text>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Btn
              label={step === 3 ? 'Save assessment' : 'Continue'}
              disabled={step === 1 && (!wiz.playerId || !activeModules.length)}
              onPress={() => {
                if (step < 3) {
                  haptics.selection();
                  setStep(step + 1);
                } else {
                  onSave();
                }
              }}
            />
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, paddingBottom: space.x10 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.x2, paddingTop: space.x2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.track },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    minHeight: touch.field,
    padding: space.x3,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.border.subtle,
    backgroundColor: color.surface.card,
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
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
