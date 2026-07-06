/* GameCard — games list row (views/games.js gameCard parity): result +
   draft/final badges, vs/opponent + date/home-away, batter/pitcher/fielder
   line counts, and the Box score / Edit / Delete action row. */
import { router } from 'expo-router';
import { ClipboardList, Pencil, Trash2 } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PillBadge } from '@/components/kit';
import CT from '@/core';
import dG from '@/lib/derive-games';
import { color, font, radius, space, type } from '@/lib/theme';

const RESULT_TONE: Record<string, 'ok' | 'danger' | 'warn' | 'neutral'> = {
  ok: 'ok',
  danger: 'danger',
  warn: 'warn',
  neutral: 'neutral',
};

export function GameCard({ game, onEdit, onDelete }: { game: any; onEdit: () => void; onDelete: () => void }) {
  const ls = dG.gameLines(game);
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.x2 }}>
        <Text style={[type.h4, { color: color.ink.hi, flex: 1 }]} numberOfLines={1}>
          {dG.vsLabel(game)}
        </Text>
        <View style={{ flexDirection: 'row', gap: space.x2 }}>
          <PillBadge label={dG.resultLabel(game)} tone={RESULT_TONE[dG.resultTone(game)]} />
          <PillBadge label={game.final ? 'Final' : 'Draft'} tone={game.final ? 'accent' : 'warn'} />
        </View>
      </View>
      <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
        {CT.formatDate(game.date)} · {game.homeAway === 'away' ? 'Away' : 'Home'}
      </Text>
      <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
        {ls.bat.length} batter{ls.bat.length === 1 ? '' : 's'} · {ls.pit.length} pitcher{ls.pit.length === 1 ? '' : 's'} ·{' '}
        {ls.fld.length} fielder{ls.fld.length === 1 ? '' : 's'}
      </Text>
      <View style={{ flexDirection: 'row', gap: space.x2, marginTop: space.x3, flexWrap: 'wrap' }}>
        <Pressable
          onPress={() => router.push(`/game/${game.id}`)}
          style={styles.primaryBtn}
          accessibilityRole="button"
          accessibilityLabel={`Open box score for ${dG.vsLabel(game)}`}>
          <ClipboardList size={14} color="#FFFFFF" strokeWidth={2} />
          <Text style={[type.label, { color: '#FFFFFF', fontFamily: font.sansSemiBold }]}>Box score</Text>
        </Pressable>
        <Pressable onPress={onEdit} style={styles.ghostBtn} accessibilityRole="button" accessibilityLabel="Edit game">
          <Pencil size={14} color={color.ink.secondary} strokeWidth={1.75} />
          <Text style={[type.label, { color: color.ink.body }]}>Edit</Text>
        </Pressable>
        <Pressable onPress={onDelete} style={styles.dangerBtn} accessibilityRole="button" accessibilityLabel="Delete game">
          <Trash2 size={14} color={color.danger.text} strokeWidth={1.75} />
          <Text style={[type.label, { color: color.danger.text }]}>Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
    padding: space.x4,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.accent.text,
  },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.surface.chip,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.danger.soft,
  },
});
