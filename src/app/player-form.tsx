/* player-form — add/edit player sheet (web views/players.js openForm parity).
   validatePlayer errors inline in danger text, warnings as non-blocking
   warn-soft notes. Birthdate is an ISO field with a LIVE age/band chip (bands
   are ALWAYS derived from birthdate at read time — never stored). Height /
   weight append a dated anthroReading when changed. */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Btn, Chip, Field, PillBadge } from '@/components/kit';
import { useToast } from '@/components/Toast';
import derive from '@/lib/derive';
import * as haptics from '@/lib/haptics';
import CT from '@/core';
import { color, radius, space, type } from '@/lib/theme';

const BATS = [
  { value: 'R', label: 'Right' },
  { value: 'L', label: 'Left' },
  { value: 'S', label: 'Switch' },
];
const THROWS = [
  { value: 'R', label: 'Right' },
  { value: 'L', label: 'Left' },
];

function Label({ children }: { children: string }) {
  return <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>{children}</Text>;
}

export default function PlayerForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = id ? CT.store.getPlayer(id) : null;
  const anthro = existing ? derive.latestAnthro(existing.id) : null;
  const toast = useToast();

  const [name, setName] = useState(existing?.name ?? '');
  const [birthdate, setBirthdate] = useState(existing?.birthdate ?? '');
  const [level, setLevel] = useState(existing?.level ?? 'youth');
  const [bats, setBats] = useState(existing?.bats ?? 'R');
  const [thr, setThr] = useState(existing?.throws ?? 'R');
  const [positions, setPositions] = useState<string[]>(existing?.positions ?? []);
  const [jersey, setJersey] = useState(existing?.jersey ?? '');
  const [heightIn, setHeightIn] = useState(anthro?.heightIn != null ? String(anthro.heightIn) : '');
  const [weightLb, setWeightLb] = useState(anthro?.weightLb != null ? String(anthro.weightLb) : '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [errors, setErrors] = useState<string[]>([]);

  const liveBand = useMemo(() => {
    const age = CT.model.ageFromBirthdate(birthdate);
    if (age == null) return null;
    return { age, band: CT.model.ageBandFromBirthdate(birthdate) };
  }, [birthdate]);

  const togglePos = (code: string) =>
    setPositions((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  const onSave = () => {
    const data = {
      name: name.trim(),
      birthdate: birthdate.trim(),
      level,
      bats,
      throws: thr,
      positions,
      jersey: jersey.trim(),
      notes: notes.trim(),
    };
    const v = CT.model.validatePlayer(data);
    if (!v.ok) {
      setErrors(v.errors);
      haptics.error();
      return;
    }
    setErrors([]);
    v.warnings.forEach((w: string) => toast.show(w));

    const saved = existing ? CT.store.update('players', existing.id, data) : CT.store.insert('players', data);

    if (heightIn || weightLb) {
      const prev = existing ? derive.latestAnthro(existing.id) : null;
      const changed = !prev || String(prev.heightIn ?? '') !== heightIn || String(prev.weightLb ?? '') !== weightLb;
      if (changed) {
        CT.store.append('anthroReadings', {
          playerId: saved.id,
          date: CT.todayISO(),
          heightIn: heightIn ? Number(heightIn) : null,
          weightLb: weightLb ? Number(weightLb) : null,
        });
      }
    }
    haptics.impactMedium();
    toast.show(existing ? 'Player updated' : 'Player added');
    router.back();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.grabber} />
      <Text style={[type.h3, { color: color.ink.hi, marginBottom: space.x3 }]}>
        {existing ? 'Edit player' : 'Add player'}
      </Text>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.x4 }}>
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="Full name"
          error={errors.find((e) => /name/i.test(e)) || null}
        />
        <View style={{ marginBottom: space.x3 }}>
          <Field
            label="Birthdate (YYYY-MM-DD)"
            value={birthdate}
            onChangeText={setBirthdate}
            placeholder="2013-04-21"
            keyboardType="numbers-and-punctuation"
            error={errors.find((e) => /birthdate/i.test(e)) || null}
          />
          {liveBand ? (
            <View style={{ flexDirection: 'row', gap: space.x2, marginTop: -space.x1 }}>
              <PillBadge label={`${liveBand.age} yrs`} tone="accent" />
              <PillBadge label={liveBand.band || 'out of youth bands'} tone={liveBand.band ? 'accent' : 'neutral'} />
            </View>
          ) : null}
        </View>

        <Label>Level</Label>
        <View style={styles.chipRow}>
          {CT.model.LEVELS.map((l: string) => (
            <Chip key={l} label={CT.model.LEVEL_LABELS?.[l] || l} active={level === l} onPress={() => setLevel(l)} compact />
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: space.x6 }}>
          <View>
            <Label>Bats</Label>
            <View style={styles.chipRow}>
              {BATS.map((b) => (
                <Chip key={b.value} label={b.value} active={bats === b.value} onPress={() => setBats(b.value)} compact />
              ))}
            </View>
          </View>
          <View>
            <Label>Throws</Label>
            <View style={styles.chipRow}>
              {THROWS.map((t) => (
                <Chip key={t.value} label={t.value} active={thr === t.value} onPress={() => setThr(t.value)} compact />
              ))}
            </View>
          </View>
        </View>

        <Label>Positions</Label>
        <View style={styles.chipRow}>
          {CT.model.POSITIONS.map((code: string) => (
            <Chip key={code} label={code} active={positions.includes(code)} onPress={() => togglePos(code)} compact />
          ))}
        </View>
        <Text style={[type.label, { color: color.ink.muted, marginBottom: space.x3 }]}>
          Pitcher (P) drives Pitch Smart tracking; Catcher (C) unlocks pop-time.
        </Text>

        <View style={{ flexDirection: 'row', gap: space.x3 }}>
          <View style={{ flex: 1 }}>
            <Field label="Jersey #" value={jersey} onChangeText={setJersey} placeholder="Optional" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Height (in)" value={heightIn} onChangeText={setHeightIn} keyboardType="decimal-pad" help="Adds a dated reading." />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Weight (lb)" value={weightLb} onChangeText={setWeightLb} keyboardType="number-pad" />
          </View>
        </View>

        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />

        {errors.length ? (
          <View style={styles.errBox}>
            {errors.map((e, i) => (
              <Text key={i} style={[type.sm, { color: color.danger.text }]}>
                {e}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
      <Btn label={existing ? 'Save changes' : 'Add player'} onPress={onSave} />
      <Pressable onPress={() => router.back()} style={styles.cancel} accessibilityRole="button">
        <Text style={[type.h4, { color: color.ink.secondary }]}>Cancel</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: color.surface.card, paddingHorizontal: space.x5, paddingTop: space.x2, paddingBottom: space.x6 },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: color.border.strong,
    marginBottom: space.x4,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 },
  errBox: {
    backgroundColor: color.danger.soft,
    borderColor: color.danger.border,
    borderWidth: 1,
    borderRadius: radius.control,
    padding: space.x3,
    gap: space.x1,
  },
  cancel: { alignItems: 'center', justifyContent: 'center', height: 44, marginTop: space.x1 },
});
