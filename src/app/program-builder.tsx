/* program-builder — full-screen modal program editor (web programs.js builder
   parity, simplified for mobile per PORT PLAN: tap-to-add is primary, 44px
   chevron reorder substitutes for SortableJS drag). Editing writes ONE
   canonical week-1 day pattern; CT.programs.dayFor's fallback (unmatched
   week/day → week-1's slot) means every week repeats it, matching the read
   grid parity check in program/[id]. "Start from template" seeds the form
   from CT.programs.templates() (copied in, never auto-stored). */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, Layers, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Btn, Chip, Field } from '@/components/kit';
import { IntensityChip } from '@/components/stage3-kit';
import { Sheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import * as haptics from '@/lib/haptics';
import dP from '@/lib/derive-programs';
import CT from '@/core';
import { color, font, radius, space, touch, type } from '@/lib/theme';

type Item = { kind: 'drill'; drillId: string; sets: number | null; reps: number | null; notes: string } | { kind: 'step'; text: string };
type Day = { weekIndex: number; dayIndex: number; title: string; intensity: string | null; items: Item[] };

const INTENSITIES = ['high', 'medium', 'low', 'recovery'];

function makeDays(n: number, prev: Day[]): Day[] {
  const out: Day[] = [];
  for (let i = 0; i < n; i++) out.push(prev[i] || { weekIndex: 0, dayIndex: i, title: '', intensity: null, items: [] });
  return out;
}

export default function ProgramBuilder() {
  const params = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const existing = params.id ? CT.store.getById('programs', params.id) : null;

  const [name, setName] = useState(existing?.name || '');
  const [progType, setProgType] = useState(existing?.type || 'custom');
  const [weeks, setWeeks] = useState(existing?.weeks || 4);
  const [dpw, setDpw] = useState(existing?.daysPerWeek || 3);
  const [description, setDescription] = useState(existing?.description || '');
  const [days, setDays] = useState<Day[]>(
    makeDays(
      existing?.daysPerWeek || 3,
      (existing?.days || []).filter((d: any) => d.weekIndex === 0).map((d: any) => ({ ...d })),
    ),
  );
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [addFor, setAddFor] = useState<number | null>(null);
  const [addMode, setAddMode] = useState<'drill' | 'step'>('drill');
  const [drillQuery, setDrillQuery] = useState('');
  const [stepText, setStepText] = useState('');

  const totalItems = days.reduce((n, d) => n + d.items.length, 0);

  const setDpwClamped = (n: number) => {
    const c = Math.max(1, Math.min(7, n));
    setDpw(c);
    setDays((prev) => makeDays(c, prev));
  };

  const patchDay = (i: number, patch: Partial<Day>) => setDays((prev) => prev.map((d, di) => (di === i ? { ...d, ...patch } : d)));

  const addDrillToDay = (dayIdx: number, drillId: string) => {
    patchDay(dayIdx, { items: [...days[dayIdx].items, { kind: 'drill', drillId, sets: null, reps: null, notes: '' }] });
    haptics.impactLight();
  };
  const addStepToDay = (dayIdx: number, text: string) => {
    if (!text.trim()) return;
    patchDay(dayIdx, { items: [...days[dayIdx].items, { kind: 'step', text: text.trim() }] });
    haptics.impactLight();
    setStepText('');
  };
  const removeItem = (dayIdx: number, itemIdx: number) => {
    patchDay(dayIdx, { items: days[dayIdx].items.filter((_, i) => i !== itemIdx) });
  };
  const moveItem = (dayIdx: number, itemIdx: number, dir: -1 | 1) => {
    const items = days[dayIdx].items.slice();
    const j = itemIdx + dir;
    if (j < 0 || j >= items.length) return;
    [items[itemIdx], items[j]] = [items[j], items[itemIdx]];
    patchDay(dayIdx, { items });
  };

  const applyTemplate = (t: any) => {
    const prog = CT.programs.toProgram(t);
    setName(prog.name);
    setProgType(prog.type);
    setWeeks(prog.weeks);
    setDpwClamped(Math.max(1, prog.daysPerWeek || 1));
    setDescription(prog.description || '');
    const src = prog.days[0];
    setDays((prev) => prev.map((d) => ({ ...d, title: src.title, items: src.items.map((it: any) => ({ ...it })) })));
    setTemplatesOpen(false);
    haptics.impactLight();
  };

  const onSave = () => {
    if (!name.trim()) {
      haptics.error();
      toast.show('Name is required.');
      return;
    }
    const data = {
      name: name.trim(),
      type: progType,
      description: description.trim(),
      weeks: Math.max(1, weeks),
      daysPerWeek: dpw,
      days: days.map((d) => ({ weekIndex: 0, dayIndex: d.dayIndex, title: d.title, intensity: d.intensity, items: d.items })),
    };
    if (existing) {
      CT.store.update('programs', existing.id, data);
      haptics.impactMedium();
      toast.show('Program updated');
      router.replace(`/program/${existing.id}`);
    } else {
      const prog = CT.store.insert('programs', { ...data, source: 'manual' });
      haptics.impactMedium();
      toast.show('Program created');
      router.replace(`/program/${prog.id}`);
    }
  };

  const drillLib = CT.store.drillLibrary().filter((d: any) => !drillQuery.trim() || d.name.toLowerCase().includes(drillQuery.trim().toLowerCase()));

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? 'Edit program' : 'New program',
          headerLeft: () => (
            <Pressable hitSlop={8} onPress={() => router.back()}>
              <X size={22} color={color.ink.secondary} strokeWidth={1.75} />
            </Pressable>
          ),
        }}
      />
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.wrap}>
          <Field label="Program name" value={name} onChangeText={setName} placeholder="Long-Toss Base" />

          <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Type</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
            {CT.model.PROGRAM_TYPES.map((t: string) => (
              <Chip key={t} label={t} compact active={progType === t} onPress={() => setProgType(t)} />
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: space.x4, marginBottom: space.x3 }}>
            <View style={{ flex: 1 }}>
              <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Weeks</Text>
              <View style={styles.stepper}>
                <Pressable onPress={() => setWeeks((w: number) => Math.max(1, w - 1))} style={styles.stepBtn}>
                  <Text style={[type.h4, { color: color.accent.text }]}>−</Text>
                </Pressable>
                <Text style={[type.h4, { color: color.ink.hi }]}>{weeks}</Text>
                <Pressable onPress={() => setWeeks((w: number) => Math.min(52, w + 1))} style={styles.stepBtn}>
                  <Text style={[type.h4, { color: color.accent.text }]}>+</Text>
                </Pressable>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Days / week</Text>
              <View style={styles.stepper}>
                <Pressable onPress={() => setDpwClamped(dpw - 1)} style={styles.stepBtn}>
                  <Text style={[type.h4, { color: color.accent.text }]}>−</Text>
                </Pressable>
                <Text style={[type.h4, { color: color.ink.hi }]}>{dpw}</Text>
                <Pressable onPress={() => setDpwClamped(dpw + 1)} style={styles.stepBtn}>
                  <Text style={[type.h4, { color: color.accent.text }]}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <Field label="Description" value={description} onChangeText={setDescription} multiline />

          {!totalItems ? (
            <Pressable onPress={() => setTemplatesOpen(true)} style={styles.templateBtn}>
              <Layers size={16} color={color.accent.text} strokeWidth={1.75} />
              <Text style={[type.sm, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Start from template</Text>
            </Pressable>
          ) : null}

          <Text style={[type.h4, { color: color.ink.hi, marginTop: space.x3, marginBottom: space.x2 }]}>
            Day pattern (repeats every week)
          </Text>
          {days.map((d, di) => (
            <View key={di} style={styles.dayCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2, marginBottom: space.x2 }}>
                <Text style={[type.data, { color: color.ink.secondary, width: 44 }]}>Day {di + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Field label="" value={d.title} onChangeText={(v) => patchDay(di, { title: v })} placeholder="Title (optional)" />
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x2 }}>
                {INTENSITIES.map((it) => (
                  <Chip
                    key={it}
                    label={dP.INT_LABEL[it]}
                    compact
                    active={d.intensity === it}
                    onPress={() => patchDay(di, { intensity: d.intensity === it ? null : it })}
                  />
                ))}
              </View>
              {d.items.map((it: any, ii: number) => (
                <View key={ii} style={styles.itemRow}>
                  <Text style={[type.sm, { color: color.ink.body, flex: 1 }]} numberOfLines={2}>
                    {it.kind === 'drill' ? dP.itemLabel(it).text : it.text}
                  </Text>
                  <Pressable onPress={() => moveItem(di, ii, -1)} hitSlop={8} style={styles.chevBtn}>
                    <ChevronUp size={16} color={color.ink.muted} strokeWidth={1.75} />
                  </Pressable>
                  <Pressable onPress={() => moveItem(di, ii, 1)} hitSlop={8} style={styles.chevBtn}>
                    <ChevronDown size={16} color={color.ink.muted} strokeWidth={1.75} />
                  </Pressable>
                  <Pressable onPress={() => removeItem(di, ii)} hitSlop={8} style={styles.chevBtn}>
                    <Trash2 size={16} color={color.danger.text} strokeWidth={1.75} />
                  </Pressable>
                </View>
              ))}
              <Pressable onPress={() => setAddFor(di)} style={styles.addRow}>
                <Text style={[type.sm, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>+ Add item</Text>
              </Pressable>
            </View>
          ))}
          <View style={{ height: space.x10 }} />
        </ScrollView>
        <View style={styles.footer}>
          <Btn label={existing ? 'Save changes' : 'Create program'} onPress={onSave} />
        </View>
      </View>

      {/* Add-item sheet */}
      <Sheet
        visible={addFor != null}
        onClose={() => setAddFor(null)}
        title="Add item"
        cta={addMode === 'step' ? 'Add step' : undefined}
        onCta={addMode === 'step' ? () => addFor != null && (addStepToDay(addFor, stepText), setAddFor(null)) : undefined}>
        <View style={{ flexDirection: 'row', gap: space.x2, marginBottom: space.x3 }}>
          <Chip label="Drill" active={addMode === 'drill'} compact onPress={() => setAddMode('drill')} />
          <Chip label="Free-text step" active={addMode === 'step'} compact onPress={() => setAddMode('step')} />
        </View>
        {addMode === 'step' ? (
          <Field label="Step" value={stepText} onChangeText={setStepText} placeholder="Warm-up, 10 min" />
        ) : (
          <>
            <Field label="Search drills" value={drillQuery} onChangeText={setDrillQuery} placeholder="Search…" />
            <View>
              {drillLib.slice(0, 40).map((d: any) => (
                <Pressable
                  key={d.id}
                  onPress={() => {
                    if (addFor != null) addDrillToDay(addFor, d.id);
                    setAddFor(null);
                  }}
                  style={styles.drillPickRow}>
                  <Text style={[type.sm, { color: color.ink.hi, flex: 1 }]} numberOfLines={1}>
                    {d.name}
                  </Text>
                  <Text style={[type.label, { color: color.ink.muted }]}>{CT.model.DRILL_CATEGORY_LABELS[d.category]}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </Sheet>

      {/* Template picker */}
      <Sheet visible={templatesOpen} onClose={() => setTemplatesOpen(false)} title="Start from template">
        {CT.programs.templates().map((t: any) => (
          <Pressable key={t.templateId} onPress={() => applyTemplate(t)} style={styles.templateRow}>
            <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{t.name}</Text>
            <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]} numberOfLines={2}>
              {t.description}
            </Text>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: touch.field,
    borderWidth: 1,
    borderColor: color.border.strong,
    borderRadius: radius.control,
    paddingHorizontal: space.x3,
    backgroundColor: color.bg.sunken,
  },
  stepBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  templateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    justifyContent: 'center',
    minHeight: touch.field,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.accent.soft,
    backgroundColor: color.accent.wash,
    marginBottom: space.x3,
  },
  dayCard: {
    borderWidth: 1,
    borderColor: color.border.subtle,
    borderRadius: radius.card,
    backgroundColor: color.surface.card,
    padding: space.x3,
    marginBottom: space.x3,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x1,
    paddingVertical: space.x1,
    borderTopWidth: 1,
    borderTopColor: color.border.divider,
  },
  chevBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  addRow: { paddingVertical: space.x2, marginTop: space.x1 },
  drillPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touch.min,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  templateRow: { paddingVertical: space.x3, borderBottomWidth: 1, borderBottomColor: color.border.divider },
  footer: {
    padding: space.x4,
    borderTopWidth: 1,
    borderTopColor: color.border.divider,
    backgroundColor: color.surface.card,
  },
});
