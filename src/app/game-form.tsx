/* game-form — add/edit game sheet (web views/games.js openGameForm parity).
   Date, home/away, opponent, runs for/against (blank = not played yet),
   innings-per-game (scales team ERA/K9/BB9 for this box score), notes. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Btn, Chip, Field } from '@/components/kit';
import { useToast } from '@/components/Toast';
import * as haptics from '@/lib/haptics';
import dG from '@/lib/derive-games';
import CT from '@/core';
import { color, radius, space, type } from '@/lib/theme';

const IPG_OPTIONS = [
  { value: 6, label: '6 (Youth)' },
  { value: 7, label: '7 (High school)' },
  { value: 9, label: '9 (College / pro)' },
];

function Label({ children }: { children: string }) {
  return <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>{children}</Text>;
}

export default function GameForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = id ? CT.store.getById('games', id) : null;
  const toast = useToast();

  const [date, setDate] = useState(existing?.date ?? CT.todayISO());
  const [homeAway, setHomeAway] = useState<'home' | 'away'>(existing?.homeAway ?? 'home');
  const [opponent, setOpponent] = useState(existing?.opponent ?? '');
  const [scoreFor, setScoreFor] = useState(existing?.scoreFor != null ? String(existing.scoreFor) : '');
  const [scoreAgainst, setScoreAgainst] = useState(existing?.scoreAgainst != null ? String(existing.scoreAgainst) : '');
  const [ipg, setIpg] = useState<number>(existing ? dG.gameIpg(existing) : dG.defaultIpg());
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const onSave = () => {
    if (!opponent.trim()) {
      setError('Opponent is required.');
      haptics.error();
      return;
    }
    if (!date.trim()) {
      setError('Date is required.');
      haptics.error();
      return;
    }
    setError(null);
    const data = {
      date: date.trim(),
      opponent: opponent.trim(),
      homeAway,
      scoreFor: scoreFor === '' ? null : Number(scoreFor) || 0,
      scoreAgainst: scoreAgainst === '' ? null : Number(scoreAgainst) || 0,
      ipg,
      notes: notes.trim(),
    };
    const saved = existing ? CT.store.update('games', existing.id, data) : CT.store.insert('games', data);
    haptics.impactMedium();
    toast.show(existing ? 'Game saved' : 'Game created');
    if (existing) router.back();
    else router.replace(`/game/${saved.id}`);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.grabber} />
      <Text style={[type.h3, { color: color.ink.hi, marginBottom: space.x3 }]}>{existing ? 'Edit game' : 'New game'}</Text>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.x4 }}>
        <View style={{ flexDirection: 'row', gap: space.x3 }}>
          <View style={{ flex: 1 }}>
            <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <Label>Home / Away</Label>
            <View style={styles.chipRow}>
              <Chip label="Home" compact active={homeAway === 'home'} onPress={() => setHomeAway('home')} />
              <Chip label="Away" compact active={homeAway === 'away'} onPress={() => setHomeAway('away')} />
            </View>
          </View>
        </View>

        <Field label="Opponent" value={opponent} onChangeText={setOpponent} placeholder="e.g. River Hawks" />

        <View style={{ flexDirection: 'row', gap: space.x3 }}>
          <View style={{ flex: 1 }}>
            <Field label="Runs for" value={scoreFor} onChangeText={setScoreFor} keyboardType="number-pad" help="Leave blank if not played." />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Runs against" value={scoreAgainst} onChangeText={setScoreAgainst} keyboardType="number-pad" />
          </View>
        </View>

        <Label>Innings per game</Label>
        <Text style={[type.label, { fontSize: 11, color: color.ink.muted, marginBottom: space.x2 }]}>
          Scales team ERA / K/9 / BB9 for this box score.
        </Text>
        <View style={styles.chipRow}>
          {IPG_OPTIONS.map((o) => (
            <Chip key={o.value} label={o.label} compact active={ipg === o.value} onPress={() => setIpg(o.value)} />
          ))}
        </View>

        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />

        {error ? (
          <View style={styles.errBox}>
            <Text style={[type.sm, { color: color.danger.text }]}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>
      <Btn label={existing ? 'Save game' : 'Create game'} onPress={onSave} />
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
  },
  cancel: { alignItems: 'center', justifyContent: 'center', height: 44, marginTop: space.x1 },
});
