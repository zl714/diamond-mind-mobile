/* checkin — Daily check-in sheet (views/armsafety.js openCheckIn parity).
   Pain 0-10 as a glove-friendly discrete tap-scale (NOT a slider). Pain at/
   above PAIN_THRESHOLD auto-escalates live as the coach taps: the referral
   banner appears immediately and the saved dailyCheckIn carries armPain=true,
   which drives the Alerts pain category and the arm-safety pain banner.
   Launched from the Home Mound quick-stack, the arm-safety console, and the
   player profile arm strip (playerId param presets + locks the player). */
import { router, useLocalSearchParams } from 'expo-router';
import { ShieldAlert } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Chip, Field } from '@/components/kit';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import dA from '@/lib/derive-armsafety';
import * as haptics from '@/lib/haptics';
import { color, font, radius, space, touch, type } from '@/lib/theme';

function SectionLabel({ children }: { children: string }) {
  return <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x2 }]}>{children}</Text>;
}

export default function CheckInScreen() {
  const params = useLocalSearchParams<{ playerId?: string }>();
  const toast = useToast();
  const players = useMemo(() => CT.store.getPlayers(), []);
  const locked = !!params.playerId;

  const [playerId, setPlayerId] = useState<string>(params.playerId || players[0]?.id || '');
  const player = CT.store.getPlayer(playerId);

  const [sleepHours, setSleepHours] = useState('');
  const [mood, setMood] = useState<number | null>(null);
  const [soreness, setSoreness] = useState<number | null>(null);
  const [painLevel, setPainLevel] = useState<number | null>(null);
  const [painLocation, setPainLocation] = useState('');

  const flagged = painLevel != null && painLevel >= dA.PAIN_THRESHOLD;
  const scale = useMemo(() => Array.from({ length: 11 }, (_, i) => i), []);

  if (!players.length) {
    return (
      <View style={styles.wrap}>
        <View style={styles.grabber} />
        <Text style={[type.h3, { color: color.ink.hi }]}>Daily check-in</Text>
        <Text style={[type.body, { color: color.ink.secondary, marginTop: space.x3 }]}>
          Add a player first (Roster) to log a check-in.
        </Text>
      </View>
    );
  }

  const onSave = () => {
    if (!player) {
      haptics.error();
      toast.show('Pick a player first.');
      return;
    }
    CT.store.insert('dailyCheckIns', CT.model.DailyCheckIn({
      playerId: player.id,
      date: CT.todayISO(),
      sleepHours: sleepHours === '' ? null : Number(sleepHours),
      mood,
      soreness,
      painLevel,
      painLocation: flagged ? painLocation : '',
    }));
    if (flagged) {
      haptics.error();
      toast.show('Pain alert created — refer to clinician');
    } else {
      haptics.impactMedium();
      toast.show('Check-in saved');
    }
    router.back();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.grabber} />
      <Text style={[type.h3, { color: color.ink.hi }]}>Daily check-in</Text>
      <Text style={[type.label, { color: color.ink.secondary, marginTop: 2, marginBottom: space.x3 }]}>
        Sleep · readiness · soreness · arm pain
      </Text>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.x4 }}>
        {!locked ? (
          <View style={{ marginBottom: space.x3 }}>
            <SectionLabel>Player</SectionLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.x2 }}>
              {players.map((p: any) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    haptics.selection();
                    setPlayerId(p.id);
                  }}
                  style={[styles.playerChip, p.id === playerId && { backgroundColor: color.accent.soft, borderColor: color.accent.text }]}>
                  <Avatar name={p.name} size={24} />
                  <Text style={[type.sm, { color: p.id === playerId ? color.accent.text : color.ink.body, fontFamily: font.sansMedium }]}>
                    {p.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : (
          <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x3 }]}>{player?.name}</Text>
        )}

        <Field label="Sleep (hrs, optional)" value={sleepHours} onChangeText={setSleepHours} keyboardType="decimal-pad" />

        <SectionLabel>Readiness (1 low – 5 great)</SectionLabel>
        <View style={{ flexDirection: 'row', gap: space.x2, marginBottom: space.x3 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Chip key={n} label={String(n)} active={mood === n} onPress={() => { haptics.selection(); setMood(n); }} />
          ))}
        </View>

        <SectionLabel>Soreness (0–10)</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
          {scale.map((n) => (
            <Chip key={n} label={String(n)} compact active={soreness === n} onPress={() => { haptics.selection(); setSoreness(n); }} />
          ))}
        </View>

        <SectionLabel>{`Arm pain (0–10) — flags an alert at ${dA.PAIN_THRESHOLD}+`}</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
          {scale.map((n) => (
            <Chip
              key={n}
              label={String(n)}
              compact
              active={painLevel === n}
              onPress={() => { haptics.selection(); setPainLevel(n); }}
            />
          ))}
        </View>

        {flagged ? (
          <>
            <View style={styles.referral}>
              <ShieldAlert size={16} color={color.danger.text} strokeWidth={1.75} />
              <Text style={[type.label, { color: color.danger.text, flex: 1 }]}>
                Arm pain {painLevel}/10 — shut down throwing and refer to a sports-medicine clinician before returning. This creates
                a pain alert.
              </Text>
            </View>
            <Field label="Pain location (optional)" value={painLocation} onChangeText={setPainLocation} placeholder="e.g. medial elbow" />
          </>
        ) : null}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        onPress={onSave}
        style={({ pressed }) => [
          styles.cta,
          { backgroundColor: flagged ? color.danger.fill : pressed ? color.accent.pressed : color.accent.text },
        ]}>
        <Text style={[type.h4, { color: '#FFFFFF' }]}>{flagged ? 'Save — flag pain alert' : 'Save check-in'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: color.surface.card, paddingHorizontal: space.x5, paddingTop: space.x2, paddingBottom: space.x6 },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: radius.pill, backgroundColor: color.border.strong, marginBottom: space.x4 },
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
  referral: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.x2,
    backgroundColor: color.danger.soft,
    borderWidth: 1,
    borderColor: color.danger.border,
    borderRadius: radius.control,
    padding: space.x3,
    marginBottom: space.x3,
  },
  cta: { height: touch.cta, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
