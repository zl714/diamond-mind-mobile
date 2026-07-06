/* Roster — stage-1 placeholder listing real players from the ported store.
   Full roster (status seams, DiamondMeter capsules, add/edit sheets) is stage 2. */
import { Users } from 'lucide-react-native';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, PillBadge } from '@/components/ui';
import { useStore } from '@/lib/useStore';
import { color, space, type } from '@/lib/theme';

export default function Roster() {
  const players = useStore((CT) =>
    CT.store.all('players').map((p: any) => ({
      id: p.id,
      name: p.name,
      band: CT.model.bandFor(p), // ALWAYS derived from birthdate at read time
      positions: (p.positions || []).join(' · '),
      pitcher: CT.model.isPitcher(p),
    })),
  );

  if (!players.length) {
    return (
      <EmptyState
        icon={Users}
        title="No players yet"
        msg="Import your web export from Settings, or add players in stage 2."
      />
    );
  }

  return (
    <FlatList
      data={players}
      keyExtractor={(p) => p.id}
      contentContainerStyle={styles.wrap}
      renderItem={({ item }) => (
        <Card style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[type.h4, { color: color.ink.hi }]}>{item.name}</Text>
            <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
              {item.positions || '—'} · {item.band}
            </Text>
          </View>
          {item.pitcher ? <PillBadge label="P" tone="accent" /> : null}
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.x3 },
});
