/* StatTable — generic horizontal-scroll numeric table (games.js numHead/
   numCells + season.js renderTable parity, adapted from HTML tables to RN).
   First column left-aligned text, the rest right-aligned tabular figures.
   Horizontally scrollable so wide box-score / leaderboard tables never force
   the page itself to scroll sideways. An optional teamRow renders a
   semibold total row using the same column cell functions. */
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Num } from '@/components/ui';
import { color, font, radius, space, type } from '@/lib/theme';

export type StatColumn<T> = {
  key: string;
  label: string;
  width?: number;
  align?: 'left' | 'right';
  cell: (row: T) => string | number;
};

export function StatTable<T>({
  columns,
  rows,
  teamRow,
  rowKey,
  onRowPress,
}: {
  columns: StatColumn<T>[];
  rows: T[];
  teamRow?: T | null;
  rowKey: (row: T) => string;
  onRowPress?: (row: T) => void;
}) {
  const widthFor = (c: StatColumn<T>) => c.width ?? (c.align === 'left' ? 132 : 58);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator style={styles.wrap}>
      <View>
        <View style={styles.headRow}>
          {columns.map((c) => (
            <View key={c.key} style={[styles.cell, { width: widthFor(c) }]}>
              <Text
                style={[type.label, { color: color.ink.muted, textAlign: c.align === 'left' ? 'left' : 'right' }]}
                numberOfLines={1}>
                {c.label}
              </Text>
            </View>
          ))}
        </View>
        {rows.map((r) => {
          const body = columns.map((c) => (
            <View key={c.key} style={[styles.cell, { width: widthFor(c) }]}>
              {c.align === 'left' ? (
                <Text style={[type.sm, { color: color.ink.hi }]} numberOfLines={1}>
                  {c.cell(r)}
                </Text>
              ) : (
                <Num style={{ ...type.data, color: color.ink.hi, textAlign: 'right' }}>{c.cell(r)}</Num>
              )}
            </View>
          ));
          if (!onRowPress) {
            return (
              <View key={rowKey(r)} style={styles.bodyRow}>
                {body}
              </View>
            );
          }
          return (
            <Pressable
              key={rowKey(r)}
              onPress={() => onRowPress(r)}
              style={({ pressed }) => [styles.bodyRow, pressed && { backgroundColor: color.surface.pressed }]}>
              {body}
            </Pressable>
          );
        })}
        {teamRow ? (
          <View style={[styles.bodyRow, styles.totalRow]}>
            {columns.map((c) => (
              <View key={c.key} style={[styles.cell, { width: widthFor(c) }]}>
                {c.align === 'left' ? (
                  <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]} numberOfLines={1}>
                    {c.cell(teamRow)}
                  </Text>
                ) : (
                  <Num style={{ ...type.data, color: color.ink.hi, textAlign: 'right', fontFamily: font.sansSemiBold }}>
                    {c.cell(teamRow)}
                  </Num>
                )}
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: color.bg.sunken, borderRadius: radius.control },
  headRow: {
    flexDirection: 'row',
    paddingVertical: space.x2,
    paddingHorizontal: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.default,
  },
  bodyRow: {
    flexDirection: 'row',
    paddingVertical: space.x2,
    paddingHorizontal: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  totalRow: { borderBottomWidth: 0, backgroundColor: color.surface.chip },
  cell: { justifyContent: 'center', paddingRight: space.x2 },
});
