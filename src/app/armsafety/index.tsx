/* armsafety/index — the Pitch Smart / Arm Safety console (views/armsafety.js
   parity). "Cleared to Pitch?" per player: color + glyph + text status,
   remaining-today, days-until-eligible, ACWR (never fabricated while
   'building'), consecutive-day + annual-innings-cap warnings, and a workload
   chart. Reached from the Home safety hero and the player profile arm strip. */
import { router } from 'expo-router';
import { HeartPulse, Shield } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ArmSafetyCard } from '@/components/ArmSafetyCard';
import { Btn, EmptyState, StatTile } from '@/components/kit';
import dA from '@/lib/derive-armsafety';
import { useStore } from '@/lib/useStore';
import { color, font, space, type } from '@/lib/theme';

export default function ArmSafetyConsole() {
  const players = useStore(() => dA.consolePlayers());
  const strip = useStore(() => dA.summaryStrip(dA.consolePlayers()));

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.title, { color: color.ink.hi }]}>Arm Safety</Text>
          <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
            {players.length ? `${players.length} arm${players.length === 1 ? '' : 's'} monitored` : 'Pitch Smart workload & ACWR'} · MLB / USA Baseball Pitch Smart
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/checkin')}
          style={styles.checkinBtn}
          accessibilityRole="button"
          accessibilityLabel="Daily check-in">
          <HeartPulse size={16} color={color.accent.text} strokeWidth={1.75} />
          <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Check-in</Text>
        </Pressable>
      </View>

      {players.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x3, marginTop: space.x2 }}>
          <StatTile label="Arms tracked" value={strip.total} />
          <StatTile label="Cleared" value={strip.green} />
          <StatTile label="Caution" value={strip.yellow} />
          <StatTile label="Not cleared" value={strip.red} />
        </View>
      ) : null}

      {players.length ? (
        <View style={{ gap: space.x3, marginTop: space.x3 }}>
          {players.map((p: any) => (
            <ArmSafetyCard key={p.id} player={p} />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={Shield}
          title="No arms to monitor yet"
          msg="Add a pitcher (or log any throwing workload) to see the Pitch Smart clearance console."
          actionLabel="Go to Players"
          onAction={() => router.push('/(tabs)/roster')}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x2 },
  checkinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: space.x3,
    borderRadius: 999,
    backgroundColor: color.accent.soft,
  },
});
