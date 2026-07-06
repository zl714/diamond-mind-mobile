/* ui.tsx — base primitives (Card, Eyebrow, Num, StatTile, PillBadge,
   EmptyState). Stage-2 additions (Avatar, Btn, Chip, Field, FeedRow, action
   EmptyState) live in kit.tsx, which re-exports these; hero marks in
   DiamondRing/DiamondMeter; sheets in Sheet.tsx; toasts in Toast.tsx. */
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { color, font, radius, shadow, space, type } from '@/lib/theme';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}

/* MANDATORY numeric cell: tabular figures, real minus U+2212. */
export function Num({
  children,
  style,
  mono,
}: {
  children: ReactNode;
  style?: TextStyle | TextStyle[];
  mono?: boolean;
}) {
  const s = String(children).replace(/-/g, '−');
  return (
    <Text
      style={[
        { fontVariant: ['tabular-nums'], fontFamily: mono ? font.mono : font.sansMedium, color: color.ink.hi },
        style,
      ]}>
      {s}
    </Text>
  );
}

export function StatTile({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Card style={styles.statTile}>
      <Eyebrow>{label}</Eyebrow>
      <Num style={[type.stat, { color: color.ink.hi, marginTop: space.x2 }]}>{value}</Num>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </Card>
  );
}

export function PillBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'ok' | 'warn' | 'danger' | 'neutral' | 'accent';
}) {
  const map = {
    ok: { bg: color.ok.soft, fg: color.ok.text, bd: color.ok.border },
    warn: { bg: color.warn.soft, fg: color.warn.text, bd: color.warn.border },
    danger: { bg: color.danger.soft, fg: color.danger.text, bd: color.danger.border },
    accent: { bg: color.accent.soft, fg: color.accent.text, bd: color.accent.soft },
    neutral: { bg: color.surface.chip, fg: color.ink.secondary, bd: color.border.subtle },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: map.bg, borderColor: map.bd }]}>
      <Text style={[type.label, { color: map.fg }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  msg,
}: {
  icon: LucideIcon;
  title: string;
  msg: string;
}) {
  return (
    <View style={styles.empty}>
      <Icon size={32} color={color.ink.muted} strokeWidth={1.5} />
      <Text style={[type.h4, { color: color.ink.strong, marginTop: space.x3 }]}>{title}</Text>
      <Text style={[type.sm, { color: color.ink.secondary, marginTop: space.x1, textAlign: 'center' }]}>{msg}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
    padding: space.cardPad,
    ...shadow.card,
  },
  eyebrow: { ...type.eyebrow, color: color.ink.secondary },
  statTile: { flex: 1, minWidth: 140 },
  statSub: { ...type.label, color: color.ink.muted, marginTop: space.x1 },
  pill: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.x3,
    paddingVertical: space.x1,
    alignSelf: 'flex-start',
  },
  empty: { alignItems: 'center', paddingVertical: space.x12, paddingHorizontal: space.x8 },
});
