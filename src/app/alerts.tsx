/* alerts — the bell target (web views/alerts.js parity). alerts.build() is
   derived at render, NEVER stored: Pain (≤21d) / Pitch Smart & ACWR /
   Adherence (<75% warn, <50% danger, min 3 due, completed ignored). Hero
   banner answers "is everything OK?", severity-sorted cards deep-link to the
   fixing surface (player profile for now — the arm-safety console lands with
   the season stage). */
import { router } from 'expo-router';
import { ArrowRight, OctagonAlert, ShieldCheck, TriangleAlert } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, Num, PillBadge, StatTile } from '@/components/kit';
import derive from '@/lib/derive';
import { useStore, CT } from '@/lib/useStore';
import { color, font, radius, space, type } from '@/lib/theme';

export default function Alerts() {
  const alerts = useStore(() => derive.buildAlerts());
  const red = alerts.filter((a: any) => a.severity === 'red').length;
  const yellow = alerts.length - red;
  const affected = new Set(alerts.map((a: any) => a.playerId)).size;

  const hero = red > 0
    ? { tone: color.danger, Icon: OctagonAlert, status: 'Action needed', sub: `${CT.plural(red, 'critical flag')}${red === 1 ? ' needs' : ' need'} a coach decision now.` }
    : yellow > 0
      ? { tone: color.warn, Icon: TriangleAlert, status: 'Monitor', sub: `${CT.plural(yellow, 'caution flag')} — watch before loading up.` }
      : { tone: { text: color.accent.text, soft: color.accent.soft, border: color.accent.soft } as any, Icon: ShieldCheck, status: 'All clear', sub: 'No active pain, Pitch Smart, workload, or adherence flags.' };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={[styles.hero, { backgroundColor: hero.tone.soft, borderColor: hero.tone.border }]}>
        <hero.Icon size={22} color={hero.tone.text} strokeWidth={1.75} />
        <View style={{ flex: 1 }}>
          <Text style={[type.h4, { color: hero.tone.text }]}>{hero.status}</Text>
          <Text style={[type.label, { color: color.ink.body, marginTop: 2 }]}>{hero.sub}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: space.x3 }}>
        <StatTile label="Active flags" value={alerts.length} />
        <StatTile label="Critical" value={red} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.x3 }}>
        <StatTile label="Caution" value={yellow} />
        <StatTile label="Players" value={affected} />
      </View>

      {alerts.map((a: any, i: number) => (
        <Pressable key={i} onPress={() => router.push(`/player/${a.playerId}`)}>
          <Card
            style={{
              borderLeftWidth: 3,
              borderLeftColor: a.severity === 'red' ? color.danger.fill : color.warn.fill,
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2 }}>
              <PillBadge label={a.severity === 'red' ? 'Critical' : 'Caution'} tone={a.severity === 'red' ? 'danger' : 'warn'} />
              <PillBadge label={a.categoryLabel} tone="neutral" />
              <View style={{ flex: 1 }} />
              <Num style={{ ...type.label, color: color.ink.muted }}>{CT.formatDate(a.date)}</Num>
            </View>
            <Text style={[type.h4, { color: color.ink.hi, marginTop: space.x2 }]}>{a.playerName}</Text>
            <Text style={[type.sm, { color: color.ink.strong, fontFamily: font.sansMedium, marginTop: 2 }]}>{a.title}</Text>
            {a.detail ? (
              <Text style={[type.label, { color: color.ink.secondary, marginTop: space.x1 }]}>{a.detail}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x1, marginTop: space.x2 }}>
              <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>View player</Text>
              <ArrowRight size={14} color={color.accent.text} strokeWidth={1.75} />
            </View>
          </Card>
        </Pressable>
      ))}

      {alerts.length ? (
        <Text style={[type.label, { color: color.ink.muted, textAlign: 'center', paddingHorizontal: space.x4 }]}>
          Youth flags are guidance, not pass/fail. Pain reports auto-escalate to a medical referral; Pitch Smart rest,
          consecutive-day, and innings limits are hard rules.
        </Text>
      ) : null}
      <View style={{ height: space.x8 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.x4,
  },
});
