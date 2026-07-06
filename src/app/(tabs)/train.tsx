/* Train — stage-1 placeholder: real drill-library counts by category.
   Programs | Drills segmented control, builder, and generator are stage 3. */
import { ClipboardList } from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, Num } from '@/components/ui';
import { useStore } from '@/lib/useStore';
import { color, space, type } from '@/lib/theme';

export default function Train() {
  const data = useStore((CT) => {
    const drills = CT.store.all('drills');
    const byCat: Record<string, number> = {};
    drills.forEach((d: any) => {
      byCat[d.category] = (byCat[d.category] || 0) + 1;
    });
    return { total: drills.length, byCat, programs: CT.store.all('programs').length };
  });

  if (!data.total) {
    return <EmptyState icon={ClipboardList} title="No drills" msg="Seeds load at boot — check core boot." />;
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Card>
        <Text style={[type.h4, { color: color.ink.hi }]}>Drill library</Text>
        {Object.entries(data.byCat).map(([cat, n]) => (
          <View key={cat} style={styles.row}>
            <Text style={[type.body, { color: color.ink.body }]}>{cat}</Text>
            <Num style={type.body}>{n}</Num>
          </View>
        ))}
        <View style={[styles.row, { borderTopWidth: 1, borderTopColor: color.border.divider, paddingTop: space.x2 }]}>
          <Text style={[type.h4, { color: color.ink.hi }]}>Total</Text>
          <Num style={type.h4}>{data.total}</Num>
        </View>
      </Card>
      <Card>
        <Text style={[type.h4, { color: color.ink.hi }]}>Programs</Text>
        <Text style={[type.sm, { color: color.ink.secondary, marginTop: space.x1 }]}>
          {data.programs} stored — builder, generator wizard and adherence charts land in stage 3.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.x2 },
});
