/* assess/[sessionId] — assessment RECEIPT (web views/assess.js receipt
   parity). Row of 56px DiamondRings per module, staggered 60ms apart (the
   everyday mini-reveal); metric table with percentile capsule + signed delta
   vs the previous reading (an improvement is 'ok' even when the number went
   down on a lower-is-better metric). */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ClipboardX } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DiamondRing } from '@/components/DiamondRing';
import { Card, EmptyState, Eyebrow, Num } from '@/components/kit';
import { Staggered } from '@/components/stage3-kit';
import CT from '@/core';
import da from '@/lib/derive-assess';
import { color, font, space, type } from '@/lib/theme';

export default function AssessReceipt() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const session = CT.store.getById('assessmentSessions', sessionId);

  if (!session) {
    return (
      <EmptyState
        icon={ClipboardX}
        title="Assessment not found"
        msg="This session may have been part of a deleted player."
      />
    );
  }

  const player = CT.store.getPlayer(session.playerId);
  const readings = da.sortReadings(da.readingsForSession(session));
  const modPcts = da.modulePcts(session);
  const anthro = da.anthroForSession(session);

  return (
    <>
      <Stack.Screen options={{ title: player ? player.name : 'Assessment' }} />
      <ScrollView contentContainerStyle={styles.wrap}>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={[type.h3, { color: color.ink.hi }]}>{player ? player.name : 'Unknown player'}</Text>
              <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
                {CT.formatDate(session.date)} · {session.type}
              </Text>
            </View>
            <Num mono style={{ ...type.label, color: color.ink.muted }}>
              {session.id}
            </Num>
          </View>
        </Card>

        {modPcts.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x4, justifyContent: 'center' }}>
            {modPcts.map((m: any, i: number) => (
              <Staggered key={m.id} index={i}>
                <View style={{ alignItems: 'center' }}>
                  <DiamondRing
                    size={56}
                    pct={m.pct ?? 0}
                    valueText={m.pct != null ? `${Math.round(m.pct)}` : '—'}
                    eyebrow={m.label}
                    sweep
                  />
                </View>
              </Staggered>
            ))}
          </View>
        ) : null}

        <Card>
          <Eyebrow>Measurements</Eyebrow>
          {readings.length ? (
            readings.map((r: any) => {
              const m = CT.model.metric(r.metricKey);
              const delta = da.deltaFor(r, m);
              const pct = da.pctFor(player, r.metricKey, r.value);
              return (
                <View key={r.id} style={styles.row}>
                  <Text style={[type.sm, { color: color.ink.body, flex: 1 }]} numberOfLines={1}>
                    {m ? m.label : r.metricKey}
                  </Text>
                  <Num style={{ ...type.data, color: color.ink.hi, width: 70, textAlign: 'right' }}>
                    {`${da.fmtVal(r.value)}${m?.unit ? ` ${m.unit}` : ''}`}
                  </Num>
                  <Text
                    style={[
                      type.label,
                      {
                        width: 70,
                        textAlign: 'right',
                        color: delta.tone === 'ok' ? color.ok.text : delta.tone === 'danger' ? color.danger.text : color.ink.muted,
                      },
                    ]}>
                    {delta.text}
                  </Text>
                  <Num style={{ ...type.label, width: 34, textAlign: 'right', color: color.ink.secondary }}>
                    {pct != null ? `P${Math.round(pct)}` : '—'}
                  </Num>
                </View>
              );
            })
          ) : (
            <Text style={[type.sm, { color: color.ink.secondary, marginTop: space.x2 }]}>No metric readings this session.</Text>
          )}
          {anthro ? (
            <View style={[styles.row, { borderTopWidth: 1, borderTopColor: color.border.divider, marginTop: space.x2, paddingTop: space.x2 }]}>
              <Text style={[type.sm, { color: color.ink.body, flex: 1 }]}>Height / Weight</Text>
              <Num style={{ ...type.data, color: color.ink.hi }}>
                {[anthro.heightIn ? `${anthro.heightIn} in` : null, anthro.weightLb ? `${anthro.weightLb} lb` : null]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </Num>
            </View>
          ) : null}
        </Card>

        {session.moduleNotes && Object.keys(session.moduleNotes).length ? (
          <Card>
            <Eyebrow>Notes</Eyebrow>
            {Object.keys(session.moduleNotes).map((k) => (
              <Text key={k} style={[type.sm, { color: color.ink.body, marginTop: space.x2 }]}>
                <Text style={{ fontFamily: font.sansSemiBold }}>{k}: </Text>
                {session.moduleNotes[k]}
              </Text>
            ))}
          </Card>
        ) : null}

        {player ? (
          <Pressable onPress={() => router.push(`/player/${player.id}`)} style={styles.linkRow}>
            <Text style={[type.sm, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>View {player.name}'s profile →</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3, paddingBottom: space.x10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  linkRow: { alignItems: 'center', paddingVertical: space.x4 },
});
