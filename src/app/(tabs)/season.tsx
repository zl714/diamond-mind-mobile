/* Season tab — Games | Season Stats (web views/games.js renderListTabs
   parity: one nav destination hosting box-score entry and the team/season
   leaderboards side by side, exactly like the web app's Games wrapper). */
import { router } from 'expo-router';
import { CalendarPlus } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Btn, EmptyState, Segments } from '@/components/kit';
import { GameCard } from '@/components/GameCard';
import { ConfirmSheet } from '@/components/Sheet';
import { SeasonStats } from '@/components/SeasonStats';
import { useToast } from '@/components/Toast';
import dG from '@/lib/derive-games';
import * as haptics from '@/lib/haptics';
import { useStore } from '@/lib/useStore';
import { color, space, type } from '@/lib/theme';

function GamesList() {
  const toast = useToast();
  const games = useStore(() => dG.gamesSorted());
  const [pendingDelete, setPendingDelete] = useState<any | null>(null);

  if (!games.length) {
    return (
      <View style={{ flex: 1 }}>
        <EmptyState
          icon={CalendarPlus}
          title="No games yet"
          msg="Create a game, then enter batting, pitching and fielding lines."
          actionLabel="New game"
          onAction={() => router.push('/game-form')}
        />
        <View style={styles.ctaWrap}>
          <Btn label="New game" onPress={() => router.push('/game-form')} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={games}
        keyExtractor={(g: any) => g.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={{ marginBottom: space.x3 }}>
            <GameCard
              game={item}
              onEdit={() => router.push({ pathname: '/game-form', params: { id: item.id } })}
              onDelete={() => setPendingDelete(item)}
            />
          </View>
        )}
      />
      <View style={styles.ctaWrap}>
        <Btn label="New game" onPress={() => router.push('/game-form')} />
      </View>
      <ConfirmSheet
        visible={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Delete game"
        confirmLabel="Delete"
        onConfirm={() => {
          if (!pendingDelete) return;
          dG.deleteGameCascade(pendingDelete);
          haptics.error();
          toast.show('Game deleted');
          setPendingDelete(null);
        }}>
        <Text style={[type.body, { color: color.ink.body }]}>
          Delete {pendingDelete ? dG.vsLabel(pendingDelete) : 'this game'} and all of its batting, pitching and fielding
          lines? Workload already logged for Pitch Smart is kept. This cannot be undone.
        </Text>
      </ConfirmSheet>
    </View>
  );
}

export default function Season() {
  const [tab, setTab] = useState<'games' | 'season'>('games');
  const gameCount = useStore((ct) => ct.store.all('games').length);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.segWrap}>
        <Segments
          options={[
            { key: 'games', label: `Games${gameCount ? ` (${gameCount})` : ''}` },
            { key: 'season', label: 'Season Stats' },
          ]}
          value={tab}
          onChange={(k) => setTab(k as any)}
        />
      </View>
      {tab === 'games' ? (
        <GamesList />
      ) : (
        <ScrollView contentContainerStyle={styles.statsWrap}>
          <SeasonStats />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  segWrap: { paddingHorizontal: space.x4, paddingTop: space.x3, paddingBottom: space.x2 },
  list: { paddingHorizontal: space.x4, paddingBottom: 120 },
  statsWrap: { padding: space.x4, gap: space.x3, paddingBottom: 48 },
  ctaWrap: { position: 'absolute', left: space.x4, right: space.x4, bottom: space.x4 },
});
