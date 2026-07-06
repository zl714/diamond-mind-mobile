/* ArmSafetyCard — one player's Pitch Smart console card (views/armsafety.js
   consoleCard parity): the big "Cleared to Pitch?" flag (color + glyph +
   text, never color alone), pain banner, KPI grid, workload chart, and a
   "Log outing" action. Shared by the all-arms console and the single-arm
   focus screen. */
import { router } from 'expo-router';
import { ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, Num, PillBadge } from '@/components/kit';
import { LogOutingSheet } from '@/components/LogOutingSheet';
import { WorkloadChart, WorkloadLegend } from '@/components/WorkloadChart';
import { ClipboardList, Plus } from 'lucide-react-native';
import CT from '@/core';
import dA from '@/lib/derive-armsafety';
import { useStore } from '@/lib/useStore';
import { color, font, radius, space, type } from '@/lib/theme';

const FLAG_TONE: Record<string, { bg: string; bd: string; fg: string; Icon: any }> = {
  red: { bg: color.danger.soft, bd: color.danger.border, fg: color.danger.text, Icon: ShieldAlert },
  yellow: { bg: color.warn.soft, bd: color.warn.border, fg: color.warn.text, Icon: TriangleAlert },
  green: { bg: color.ok.soft, bd: color.ok.border, fg: color.ok.text, Icon: ShieldCheck },
};

function Kpi({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={[type.label, { color: color.ink.muted }]}>{label}</Text>
      <Num style={{ ...type.h4, color: tone === 'danger' ? color.danger.text : color.ink.hi, marginTop: 2 }}>{value}</Num>
    </View>
  );
}

export function ArmSafetyCard({ player, expandable = true }: { player: any; expandable?: boolean }) {
  const [logOpen, setLogOpen] = useState(false);
  // Subscribe via useStore (not a bare CT.store.byPlayer read) so this card
  // re-renders the instant a workload log is appended from its own "Log
  // outing" sheet — otherwise it only refreshes when some ancestor happens
  // to re-render for an unrelated reason.
  const logs = useStore((ct) => ct.store.byPlayer('workloadLogs', player.id));
  const v = CT.pitchsmart.evaluate(player, logs);
  const flag = dA.flagCopy(v);
  const pain = dA.painBanner(player);
  const tone = FLAG_TONE[v.status];
  const age = CT.model.ageFromBirthdate(player.birthdate);
  const subtitle = `${v.ageBand}${age != null ? ` · ${age} yrs` : ''} · daily max ${v.dailyMax} · throws ${player.throws || '?'}`;
  const acwrRatio = v.acwr.ratio != null ? v.acwr.ratio.toFixed(2) : '—';
  const acwrTone = v.acwr.zone === 'danger' ? 'danger' : v.acwr.zone === 'caution' ? 'warn' : v.acwr.zone === 'building' ? 'neutral' : 'ok';
  const chart = logs.length ? dA.buildWorkloadChart(player, v, logs) : null;

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x2 }}>
        <View style={[styles.dot, { backgroundColor: tone.fg }]} />
        <Pressable
          style={{ flex: 1 }}
          onPress={expandable ? () => router.push(`/armsafety/${player.id}`) : undefined}
          disabled={!expandable}>
          <Text style={[type.h4, { color: color.ink.hi }]}>{player.name}</Text>
          <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>{subtitle}</Text>
        </Pressable>
        <Pressable
          onPress={() => setLogOpen(true)}
          style={styles.logBtn}
          accessibilityRole="button"
          accessibilityLabel={`Log outing for ${player.name}`}>
          <Plus size={14} color={color.accent.text} strokeWidth={2} />
          <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Log outing</Text>
        </Pressable>
      </View>

      <View style={[styles.flag, { backgroundColor: tone.bg, borderColor: tone.bd }]}>
        <tone.Icon size={22} color={tone.fg} strokeWidth={1.75} />
        <View style={{ flex: 1 }}>
          <Text style={[type.h4, { color: tone.fg }]}>{flag.head}</Text>
          <Text style={[type.label, { color: color.ink.body, marginTop: 2 }]}>{flag.sub}</Text>
        </View>
      </View>

      {pain ? (
        <View style={styles.painBanner}>
          <ShieldAlert size={16} color={color.danger.text} strokeWidth={1.75} />
          <Text style={[type.label, { color: color.danger.text, flex: 1 }]}>
            Arm pain reported {CT.relativeDate(pain.date)}
            {pain.location ? ` (${pain.location})` : ''}. {pain.text}
          </Text>
        </View>
      ) : null}

      <View style={styles.kpiGrid}>
        <Kpi label="Remaining today" value={`${v.remainingToday} / ${v.dailyMax}`} tone={v.remainingToday <= 0 ? 'danger' : undefined} />
        <Kpi
          label="Days until eligible"
          value={(v.restEligibleInDays || v.daysUntilEligible) > 0 ? `${v.restEligibleInDays || v.daysUntilEligible}d` : 'Now'}
        />
        <View style={styles.kpi}>
          <Text style={[type.label, { color: color.ink.muted }]}>ACWR (7d:28d)</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x1, marginTop: 2 }}>
            <Num style={{ ...type.h4, color: color.ink.hi }}>{acwrRatio}</Num>
            <PillBadge label={v.acwr.zone} tone={acwrTone as any} />
          </View>
        </View>
        <Kpi label="Consecutive days" value={String(v.consecutiveStreak)} tone={v.consecutiveStreak >= 3 ? 'danger' : undefined} />
      </View>
      <View style={{ marginTop: space.x2 }}>
        <Text style={[type.label, { color: color.ink.muted }]}>Rolling 12-mo innings (cap {v.inningsCap})</Text>
        <View style={styles.capTrack}>
          <View
            style={[
              styles.capFill,
              {
                width: `${Math.min(100, (v.rolling12moInnings / v.inningsCap) * 100)}%`,
                backgroundColor: v.overInningsCap ? color.danger.fill : color.accent.text,
              },
            ]}
          />
        </View>
        <Num style={{ ...type.data, color: v.overInningsCap ? color.danger.text : color.ink.hi, marginTop: 2 }}>
          {v.rolling12moInnings.toFixed(1)} IP
        </Num>
      </View>

      {v.reasons.length ? (
        <View style={{ marginTop: space.x2 }}>
          {v.reasons.map((r: string, i: number) => (
            <Text key={i} style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
              • {r}
            </Text>
          ))}
        </View>
      ) : null}

      {chart ? (
        <View style={{ marginTop: space.x3 }}>
          <WorkloadChart points={chart.points} yMax={chart.yMax} />
          <WorkloadLegend />
          <Text style={[type.label, { color: color.ink.muted, marginTop: space.x1, fontSize: 11 }]}>
            Shaded columns = Pitch Smart required-rest days.
          </Text>
        </View>
      ) : (
        <View style={{ marginTop: space.x3 }}>
          <EmptyState icon={ClipboardList} title="No workload logged" msg={`Log an outing to start tracking arm safety for ${player.name}.`} />
        </View>
      )}

      <LogOutingSheet visible={logOpen} onClose={() => setLogOpen(false)} player={player} />
    </Card>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.accent.soft,
  },
  flag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    borderWidth: 1,
    borderRadius: radius.control,
    padding: space.x3,
    marginTop: space.x3,
  },
  painBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.x2,
    backgroundColor: color.danger.soft,
    borderWidth: 1,
    borderColor: color.danger.border,
    borderRadius: radius.control,
    padding: space.x3,
    marginTop: space.x2,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.x4,
    marginTop: space.x3,
  },
  kpi: { minWidth: 120 },
  capTrack: { height: 8, borderRadius: 4, backgroundColor: color.track, overflow: 'hidden', marginTop: space.x1 },
  capFill: { height: 8, borderRadius: 4 },
});
