/* Home — stage-1 placeholder proving the core is live and reactive:
   real KPI counts from the ported store (safety hero / Today / feed land in
   stage 2). */
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, Eyebrow, PillBadge, StatTile } from '@/components/ui';
import { useStore } from '@/lib/useStore';
import { color, space, type } from '@/lib/theme';

export default function Home() {
  const kpi = useStore((CT) => {
    const players = CT.store.all('players');
    const pitchers = players.filter((p: any) => CT.model.isPitcher(p));
    const verdicts = pitchers.map((p: any) =>
      CT.pitchsmart.evaluate(p, CT.store.byPlayer('workloadLogs', p.id)),
    );
    return {
      players: players.length,
      pitchers: pitchers.length,
      cleared: verdicts.filter((v: any) => v.cleared).length,
      red: verdicts.filter((v: any) => v.status === 'red').length,
      drills: CT.store.all('drills').length,
      programs: CT.store.all('programs').length,
    };
  });

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Card>
        <Eyebrow>Arms cleared</Eyebrow>
        <View style={styles.heroRow}>
          <Text style={[type.stat, { color: color.ink.hi }]}>
            {kpi.cleared}/{kpi.pitchers}
          </Text>
          <PillBadge
            label={kpi.red > 0 ? `${kpi.red} not cleared` : 'All clear'}
            tone={kpi.red > 0 ? 'danger' : 'ok'}
          />
        </View>
        <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
          Safety hero + attention rollup land in stage 2 — Pitch Smart is already live above.
        </Text>
      </Card>

      <View style={styles.tiles}>
        <StatTile label="Players" value={kpi.players} sub={`${kpi.pitchers} pitchers`} />
        <StatTile label="Drill library" value={kpi.drills} sub="seeded + custom" />
      </View>
      <View style={styles.tiles}>
        <StatTile label="Programs" value={kpi.programs} />
        <StatTile label="Arms cleared" value={`${kpi.cleared}/${kpi.pitchers}`} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: space.x3, marginTop: space.x2 },
  tiles: { flexDirection: 'row', gap: space.x3 },
});
