/* Roster — players list (web views/players.js parity). 60px rows: 3px left
   Pitch Smart status seam, initials avatar, name, meta line (band · age · pos
   · B/T · #), whisper ht/wt, right-side status pills (Pain / clearance /
   Assess due — color + text, never color alone). Search below the header on
   the sunken surface; "Recently deleted" restore bar covers a missed undo
   toast; pinned Add-player CTA. Search-empty is distinct from true-empty. */
import { router } from 'expo-router';
import { ClipboardList, Search, UserPlus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Undo2, X } from 'lucide-react-native';

import { Avatar, Btn, EmptyState, Num, PillBadge, Segments } from '@/components/kit';
import derive from '@/lib/derive';
import da from '@/lib/derive-assess';
import { useToast } from '@/components/Toast';
import { useStore, CT } from '@/lib/useStore';
import { color, font, radius, shadow, space, touch, type } from '@/lib/theme';

const MODULE_LABEL: Record<string, string> = { hitting: 'Hitting', throwing: 'Throwing', speed: 'Speed', fielding: 'Fielding', body: 'Body' };

function AssessRow({ s }: { s: any }) {
  const player = CT.store.getPlayer(s.playerId);
  return (
    <Pressable
      onPress={() => router.push(`/assess/${s.id}`)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.surface.pressed }]}>
      <Avatar name={player ? player.name : '?'} />
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{player ? player.name : 'Unknown player'}</Text>
        <Text style={[type.label, { color: color.ink.secondary, marginTop: 1 }]} numberOfLines={1}>
          {(s.modules || []).map((m: string) => MODULE_LABEL[m] || m).join(' · ') || 'Legacy session'}
        </Text>
      </View>
      <Num style={{ ...type.label, color: color.ink.muted }}>{CT.formatDate(s.date)}</Num>
    </Pressable>
  );
}

function AssessmentsList() {
  const { sessions } = useStore((ct: any) => ({ sessions: da.sessionsSorted() }));
  return (
    <View style={{ flex: 1 }}>
      {sessions.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assessments yet"
          msg="Run a modular assessment to start tracking percentiles."
          actionLabel="New assessment"
          onAction={() => router.push('/assess/new')}
        />
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(s: any) => s.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <AssessRow s={item} />}
        />
      )}
      <View style={styles.ctaWrap}>
        <Btn label="New assessment" onPress={() => router.push('/assess/new')} />
      </View>
    </View>
  );
}

const SEAM: Record<string, string> = {
  red: color.danger.fill,
  yellow: color.warn.fill,
  green: color.ok.fill,
};

function PlayerRow({ p }: { p: any }) {
  const st = derive.rosterStatus(p);
  const age = CT.model.ageFromBirthdate(p.birthdate);
  const band = CT.model.bandFor(p) || '—';
  const anthro = derive.latestAnthro(p.id);
  const whisper = [anthro ? derive.heightStr(anthro.heightIn) : null, anthro?.weightLb != null ? `${anthro.weightLb} lb` : null]
    .filter(Boolean)
    .join(' · ');
  const meta =
    `${band}${age != null ? ` · ${age}y` : ''} · ${(p.positions || []).slice(0, 3).join('/') || '—'}` +
    ` · ${p.bats || '?'}/${p.throws || '?'}${p.jersey ? ` · #${p.jersey}` : ''}`;

  return (
    <Pressable
      onPress={() => router.push(`/player/${p.id}`)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.surface.pressed }]}>
      <View style={[styles.seam, { backgroundColor: st.clearance ? SEAM[st.clearance.status] : color.border.subtle }]} />
      <Avatar name={p.name} />
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{p.name}</Text>
        <Text style={[type.label, { color: color.ink.secondary, marginTop: 1 }]} numberOfLines={1}>
          {meta}
        </Text>
        {whisper ? <Num style={{ ...type.label, fontSize: 11, color: color.ink.muted }}>{whisper}</Num> : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {st.pain ? <PillBadge label={st.pain.label} tone="danger" /> : null}
        {st.clearance ? <PillBadge label={st.clearance.label} tone={st.clearance.tone} /> : null}
        {st.assess ? <PillBadge label={st.assess.label} tone="warn" /> : null}
      </View>
    </Pressable>
  );
}

export default function Roster() {
  const [tab, setTab] = useState<'players' | 'assess'>('players');
  const [q, setQ] = useState('');
  const toast = useToast();

  const { players, trash } = useStore((ct) => ({
    players: ct.store.getPlayers(),
    trash: ct.store.peekTrash(),
  }));
  const [dismissedTrash, setDismissedTrash] = useState<string | null>(null);

  const filtered = q.trim()
    ? players.filter((p: any) => p.name.toLowerCase().includes(q.trim().toLowerCase()))
    : players;

  if (tab === 'assess') {
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.segWrap}>
          <Segments
            options={[
              { key: 'players', label: 'Players' },
              { key: 'assess', label: 'Assessments' },
            ]}
            value={tab}
            onChange={(k) => setTab(k as any)}
          />
        </View>
        <AssessmentsList />
      </View>
    );
  }

  const restoreBar =
    trash && trash.snapshot?.player && trash.snapshot.player.id !== dismissedTrash ? (
      <View style={styles.restoreBar}>
        <Undo2 size={18} color={color.ink.secondary} strokeWidth={1.75} />
        <Text style={[type.sm, { color: color.ink.body, flex: 1 }]}>
          Recently deleted: <Text style={{ fontFamily: font.sansSemiBold }}>{trash.snapshot.player.name}</Text>
        </Text>
        <Pressable
          hitSlop={8}
          onPress={() => {
            const restored = CT.store.restoreTrash();
            if (restored) {
              toast.show(`Restored ${restored.name}`);
              router.push(`/player/${restored.id}`);
            } else {
              toast.show('Undo window expired.');
            }
          }}>
          <Text style={[type.sm, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Restore</Text>
        </Pressable>
        <Pressable hitSlop={8} onPress={() => setDismissedTrash(trash.snapshot.player.id)} accessibilityLabel="Dismiss">
          <X size={18} color={color.ink.muted} strokeWidth={1.75} />
        </Pressable>
      </View>
    ) : null;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.segWrap}>
        <Segments
          options={[
            { key: 'players', label: 'Players' },
            { key: 'assess', label: 'Assessments' },
          ]}
          value={tab}
          onChange={(k) => setTab(k as any)}
        />
      </View>
      <View style={styles.searchWrap}>
        <Search size={18} color={color.ink.muted} strokeWidth={1.75} />
        <TextInput
          style={styles.search}
          value={q}
          onChangeText={setQ}
          placeholder={`Search ${players.length} player${players.length === 1 ? '' : 's'}`}
          placeholderTextColor={color.ink.muted}
        />
      </View>
      {restoreBar}
      {players.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No players yet"
          msg="Add your first player to get started — or import your web export from Settings."
          actionLabel="Add player"
          onAction={() => router.push('/player-form')}
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matches" msg={`No player matches “${q.trim()}”.`} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(p: any) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <PlayerRow p={item} />}
        />
      )}
      {/* pinned full-width CTA */}
      <View style={styles.ctaWrap}>
        <Btn label="Add player" onPress={() => router.push('/player-form')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  segWrap: { paddingHorizontal: space.x4, paddingTop: space.x3 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    marginHorizontal: space.x4,
    marginTop: space.x3,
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    minHeight: 60,
    paddingVertical: space.x2,
    paddingRight: space.x3,
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
    marginBottom: space.x2,
    overflow: 'hidden',
    ...shadow.card,
  },
  seam: { width: 3, alignSelf: 'stretch', marginRight: space.x1 },
  restoreBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x2,
    marginHorizontal: space.x4,
    marginBottom: space.x2,
    padding: space.x3,
    backgroundColor: color.surface.chip,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  ctaWrap: {
    position: 'absolute',
    left: space.x4,
    right: space.x4,
    bottom: space.x4,
  },
});
