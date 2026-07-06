/* Train — Programs | Drills segmented (web programs.js + drill-library.js
   parity). Programs: adherence bars + active assignment cards + program list
   (source chip for generated programs) + "+ New" (builder) + wand (generator
   wizard via a player-picker sheet). Drills: search + 5 category chips + CRUD
   via DrillSheet; 59 seeded drl_seed_* rows are ordinary editable/deletable
   rows (no special chrome). */
import { router } from 'expo-router';
import { ClipboardList, Play, Plus, Search, Wand2 } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdherenceBars, AssignmentCard } from '@/components/stage3-kit';
import { Btn, Card, Chip, EmptyState, Eyebrow, Num, PillBadge, Segments } from '@/components/kit';
import { DrillSheet } from '@/components/DrillSheet';
import { Sheet } from '@/components/Sheet';
import dP from '@/lib/derive-programs';
import * as haptics from '@/lib/haptics';
import { useStore, CT } from '@/lib/useStore';
import { color, font, radius, shadow, space, touch, type } from '@/lib/theme';

// ---------------------------------------------------------------------------
// Programs sub-view
// ---------------------------------------------------------------------------
function PlayerPickSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const players = CT.store.getPlayers();
  return (
    <Sheet visible={visible} onClose={onClose} title="Generate a program for…">
      {players.length ? (
        players.map((p: any) => (
          <Pressable
            key={p.id}
            onPress={() => {
              onClose();
              router.push(`/generate/${p.id}`);
            }}
            style={styles.pickRow}>
            <Text style={[type.body, { color: color.ink.hi }]}>{p.name}</Text>
            <Text style={[type.label, { color: color.ink.muted }]}>{CT.model.bandFor(p) || '—'}</Text>
          </Pressable>
        ))
      ) : (
        <Text style={[type.body, { color: color.ink.secondary }]}>Add a player first.</Text>
      )}
    </Sheet>
  );
}

function ProgramRow({ prog }: { prog: any }) {
  return (
    <Pressable
      onPress={() => router.push(`/program/${prog.id}`)}
      style={({ pressed }) => [styles.progRow, pressed && { backgroundColor: color.surface.pressed }]}>
      <View style={{ flex: 1 }}>
        <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]} numberOfLines={1}>
          {prog.name}
        </Text>
        <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
          {prog.type} · {prog.weeks}w × {Math.max(1, prog.daysPerWeek || 1)}d
        </Text>
      </View>
      {prog.source === 'generated' ? <PillBadge label="Generated" tone="accent" /> : null}
    </Pressable>
  );
}

function ProgramsView() {
  const [pickPlayer, setPickPlayer] = useState(false);
  const { assignments, programs, bars } = useStore(() => ({
    assignments: dP.activeAssignments(),
    programs: CT.store.all('programs').filter((p: any) => !p.archived),
    bars: dP.adherenceBars(),
  }));

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      {bars.length ? (
        <Card>
          <Eyebrow>Adherence</Eyebrow>
          <View style={{ marginTop: space.x2 }}>
            <AdherenceBars bars={bars} />
          </View>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.x2 }}>
        <Text style={[type.h4, { color: color.ink.hi }]}>Active assignments</Text>
      </View>
      {assignments.length ? (
        <View style={{ gap: space.x3 }}>
          {assignments.map((a: any) => (
            <AssignmentCard key={a.id} a={a} />
          ))}
        </View>
      ) : (
        <Text style={[type.sm, { color: color.ink.secondary }]}>No active assignments — build or generate a program below.</Text>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.x4 }}>
        <Text style={[type.h4, { color: color.ink.hi }]}>Programs</Text>
        <View style={{ flexDirection: 'row', gap: space.x2 }}>
          <Pressable hitSlop={8} onPress={() => setPickPlayer(true)} style={styles.iconBtn} accessibilityLabel="Generate a program">
            <Wand2 size={18} color={color.accent.text} strokeWidth={1.75} />
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push('/program-builder')} style={styles.iconBtn} accessibilityLabel="New program">
            <Plus size={18} color={color.accent.text} strokeWidth={1.75} />
          </Pressable>
        </View>
      </View>
      {programs.length ? (
        programs.map((p: any) => <ProgramRow key={p.id} prog={p} />)
      ) : (
        <EmptyState
          icon={ClipboardList}
          title="No programs yet"
          msg="Build a training program by hand, or generate one from a player's assessed numbers."
        />
      )}
      <PlayerPickSheet visible={pickPlayer} onClose={() => setPickPlayer(false)} />
      <View style={{ height: space.x10 }} />
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Drills sub-view
// ---------------------------------------------------------------------------
function DrillsView() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | 'new' | null>(null);

  const drills = useStore((ct) => ct.store.drillLibrary());
  const filtered = drills.filter((d: any) => {
    if (cat && d.category !== cat) return false;
    if (q.trim() && !d.name.toLowerCase().includes(q.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.searchWrap}>
        <Search size={18} color={color.ink.muted} strokeWidth={1.75} />
        <TextInput
          style={styles.search}
          value={q}
          onChangeText={setQ}
          placeholder={`Search ${drills.length} drills`}
          placeholderTextColor={color.ink.muted}
        />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, paddingHorizontal: space.x4, marginBottom: space.x2 }}>
        {CT.model.DRILL_CATEGORIES.map((c: string) => (
          <Chip
            key={c}
            label={CT.model.DRILL_CATEGORY_LABELS[c] || c}
            compact
            active={cat === c}
            onPress={() => {
              haptics.selection();
              setCat(cat === c ? null : c);
            }}
          />
        ))}
      </View>
      {!drills.length ? (
        <EmptyState icon={ClipboardList} title="No drills" msg="Seeds load at boot — check core boot." />
      ) : !filtered.length ? (
        <EmptyState icon={Search} title="No matches" msg={q.trim() ? `No drill matches “${q.trim()}”.` : 'No drills in this category.'} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(d: any) => d.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setEditing(item)}
              style={({ pressed }) => [styles.drillRow, pressed && { backgroundColor: color.surface.pressed }]}>
              <View style={{ flex: 1 }}>
                <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]} numberOfLines={1}>
                  {(item.equipment || []).join(', ') || 'No equipment'}
                </Text>
              </View>
              {item.videoUrl ? <Play size={16} color={color.accent.text} strokeWidth={1.75} /> : null}
              <PillBadge label={CT.model.DRILL_CATEGORY_LABELS[item.category] || item.category} tone="neutral" />
            </Pressable>
          )}
        />
      )}
      <View style={styles.ctaWrap}>
        <Btn label="Add drill" onPress={() => setEditing('new')} />
      </View>
      <DrillSheet drill={editing === 'new' ? null : editing} visible={!!editing} onClose={() => setEditing(null)} />
    </View>
  );
}

// ---------------------------------------------------------------------------
export default function Train() {
  const [tab, setTab] = useState<'programs' | 'drills'>('programs');
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.segWrap}>
        <Segments
          options={[
            { key: 'programs', label: 'Programs' },
            { key: 'drills', label: 'Drills' },
          ]}
          value={tab}
          onChange={(k) => setTab(k as any)}
        />
      </View>
      {tab === 'programs' ? <ProgramsView /> : <DrillsView />}
    </View>
  );
}

const styles = StyleSheet.create({
  segWrap: { paddingHorizontal: space.x4, paddingTop: space.x3, paddingBottom: space.x2 },
  wrap: { padding: space.x4, gap: space.x3, paddingBottom: space.x10 },
  progRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    minHeight: touch.min,
    paddingVertical: space.x2,
    paddingHorizontal: space.x3,
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
    marginTop: space.x2,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: color.accent.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: touch.field,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    marginHorizontal: space.x4,
    marginBottom: space.x2,
    paddingHorizontal: space.x3,
    height: touch.min,
    backgroundColor: color.bg.sunken,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.border.subtle,
  },
  search: { flex: 1, ...type.body, color: color.ink.hi, height: '100%' },
  list: { paddingHorizontal: space.x4, paddingBottom: 120 },
  drillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    minHeight: 56,
    paddingVertical: space.x2,
    paddingHorizontal: space.x3,
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
    marginBottom: space.x2,
    ...shadow.card,
  },
  ctaWrap: { position: 'absolute', left: space.x4, right: space.x4, bottom: space.x4 },
});
