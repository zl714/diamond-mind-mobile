/* armsafety/[pid] — single-arm focus console (views/armsafety.js deep-link
   parity: #/armsafety/<playerId>). Same card as the console, plus check-in
   history for this player and a direct "Daily check-in" shortcut that
   presets + locks the player. */
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, HeartPulse, SearchX } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ArmSafetyCard } from '@/components/ArmSafetyCard';
import { EmptyState, Num, PillBadge } from '@/components/kit';
import CT from '@/core';
import dA from '@/lib/derive-armsafety';
import { useStore } from '@/lib/useStore';
import { color, font, radius, space, type } from '@/lib/theme';

export default function SingleArmScreen() {
  const { pid } = useLocalSearchParams<{ pid: string }>();
  const player = useStore((ct) => ct.store.getPlayer(pid));
  const checkIns = useStore((ct) =>
    ct.store.byPlayer('dailyCheckIns', pid).slice().sort((a: any, b: any) => (a.date < b.date ? 1 : -1)),
  );

  if (!player) {
    return (
      <View style={{ padding: space.x4 }}>
        <EmptyState icon={SearchX} title="Player not found" msg="That player no longer exists." />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => router.push('/armsafety')} style={styles.backLink} accessibilityRole="button">
          <ArrowLeft size={16} color={color.accent.text} strokeWidth={1.75} />
          <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>All arms</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push({ pathname: '/checkin', params: { playerId: player.id } })}
          style={styles.checkinBtn}
          accessibilityRole="button">
          <HeartPulse size={16} color={color.accent.text} strokeWidth={1.75} />
          <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Check-in</Text>
        </Pressable>
      </View>

      <ArmSafetyCard player={player} expandable={false} />

      <View style={{ marginTop: space.x3 }}>
        <Text style={[type.h4, { color: color.ink.hi, marginBottom: space.x2 }]}>Check-in history</Text>
        {checkIns.length ? (
          checkIns.slice(0, 20).map((c: any) => {
            const flagged = dA.painFlagged(c);
            return (
              <View key={c.id} style={styles.checkRow}>
                <Text style={[type.label, { color: color.ink.secondary, minWidth: 84 }]}>{CT.relativeDate(c.date)}</Text>
                <Num style={{ ...type.sm, color: color.ink.body, flex: 1 }}>
                  {c.sleepHours != null ? `${c.sleepHours}h sleep · ` : ''}
                  {c.mood != null ? `${c.mood}/5 ready · ` : ''}
                  {c.soreness != null ? `${c.soreness}/10 sore` : ''}
                </Num>
                {flagged ? (
                  <PillBadge label={`Pain ${c.painLevel != null ? c.painLevel + '/10' : ''}${c.painLocation ? ' · ' + c.painLocation : ''}`} tone="danger" />
                ) : null}
              </View>
            );
          })
        ) : (
          <Text style={[type.body, { color: color.ink.secondary }]}>No check-ins yet.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.accent.soft,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    paddingVertical: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
});
