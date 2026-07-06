/* kit.tsx — stage-2 primitives: Avatar, Btn, Chip, Field, FeedRow/FeedDay and
   an action-capable EmptyState. Re-exports the stage-1 basics from ui.tsx so
   screens import everything from '@/components/kit'. */
import type { LucideIcon } from 'lucide-react-native';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type ViewStyle,
} from 'react-native';

import CT from '@/core';
import { color, font, radius, space, touch, type } from '@/lib/theme';
import { Num } from '@/components/ui';

export { Card, Eyebrow, Num, PillBadge, StatTile } from '@/components/ui';

/** Empty state with an optional pinned action (every list ships one). */
export function EmptyState({
  icon: Icon,
  title,
  msg,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  msg: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Icon size={32} color={color.ink.muted} strokeWidth={1.5} />
      <Text style={[type.h4, { color: color.ink.strong, marginTop: space.x3 }]}>{title}</Text>
      <Text style={[type.sm, { color: color.ink.secondary, marginTop: space.x1, textAlign: 'center' }]}>{msg}</Text>
      {actionLabel && onAction ? (
        <Btn label={actionLabel} onPress={onAction} style={{ marginTop: space.x4, minWidth: 200 }} />
      ) : null}
    </View>
  );
}

/** Initials avatar (web .avatar parity — accent-soft chip, accent-text ink). */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color.accent.soft,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ fontFamily: font.sansSemiBold, fontSize: size * 0.38, color: color.accent.text }}>
        {CT.initials(name)}
      </Text>
    </View>
  );
}

/** Shared button. Primary = accent.text fill w/ white (5.3:1). */
export function Btn({
  label,
  onPress,
  tone = 'primary',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const bg = disabled
    ? color.border.strong
    : tone === 'primary'
      ? color.accent.text
      : tone === 'danger'
        ? color.danger.fill
        : color.surface.chip;
  const fg = tone === 'ghost' ? color.ink.strong : '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: pressed ? 0.85 : 1 }, style]}>
      <Text style={[type.h4, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** Selectable chip (focus chips, rpe/pain scales, position grid, segments). */
export function Chip({
  label,
  active,
  onPress,
  compact,
  disabled,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  compact?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        compact && styles.chipCompact,
        {
          backgroundColor: active ? color.accent.soft : pressed ? color.surface.pressed : color.surface.chip,
          borderColor: active ? color.accent.text : color.border.subtle,
          opacity: disabled ? 0.45 : 1,
        },
      ]}>
      <Text
        style={[
          compact ? type.label : type.sm,
          { color: active ? color.accent.text : color.ink.body, fontFamily: font.sansMedium },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Segmented control row built from chips (Players | Assessments etc.). */
export function Segments({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: space.x2 }}>
      {options.map((o) => (
        <Chip key={o.key} label={o.label} active={o.key === value} onPress={() => onChange(o.key)} compact />
      ))}
    </View>
  );
}

/** Labeled input on the sunken surface (52px field-first target). */
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  error,
  help,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  error?: string | null;
  help?: string;
  multiline?: boolean;
}) {
  return (
    <View style={{ marginBottom: space.x3 }}>
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          multiline ? { height: touch.field * 1.6, paddingTop: space.x2, textAlignVertical: 'top' } : null,
          error ? { borderColor: color.danger.fill } : null,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.ink.muted}
        keyboardType={keyboardType}
        multiline={multiline}
      />
      {error ? <Text style={[type.label, { color: color.danger.text, marginTop: space.x1 }]}>{error}</Text> : null}
      {!error && help ? <Text style={[type.label, { color: color.ink.muted, marginTop: space.x1 }]}>{help}</Text> : null}
    </View>
  );
}

/** Activity-feed row: colored kind dot + bold action + muted outcome +
    right-aligned relative time (web dm-feed-item parity). */
const FEED_DOT: Record<string, string> = {
  session: color.accent.brand,
  assessment: '#66CDF5', // web --accent-400 equivalent
  pain: color.danger.fill,
  game: color.ink.secondary,
};

export function FeedRow({
  kind,
  title,
  outcome,
  time,
  deltas,
  onPress,
}: {
  kind: string;
  title: string;
  outcome: string;
  time: string;
  deltas?: { text: string; tone: 'ok' | 'danger' | 'neutral' }[];
  onPress?: () => void;
}) {
  const body = (
    <>
      <View style={[styles.feedDot, { backgroundColor: FEED_DOT[kind] || color.ink.muted }]} />
      <View style={{ flex: 1 }}>
        <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{title}</Text>
        <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]} numberOfLines={2}>
          {outcome}
        </Text>
        {deltas && deltas.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x1, marginTop: space.x1 }}>
            {deltas.map((d, i) => (
              <View
                key={i}
                style={[
                  styles.deltaChip,
                  {
                    backgroundColor:
                      d.tone === 'ok' ? color.ok.soft : d.tone === 'danger' ? color.danger.soft : color.surface.chip,
                  },
                ]}>
                <Num
                  style={{
                    fontSize: 11,
                    color: d.tone === 'ok' ? color.ok.text : d.tone === 'danger' ? color.danger.text : color.ink.secondary,
                  }}>
                  {d.text}
                </Num>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <Num style={{ ...type.label, color: color.ink.muted }}>{time}</Num>
    </>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.feedRow, pressed && { backgroundColor: color.surface.pressed }]}>
        {body}
      </Pressable>
    );
  }
  return <View style={styles.feedRow}>{body}</View>;
}

/** Day header for feeds (Today / Yesterday / date). */
export function FeedDay({ label }: { label: string }) {
  return (
    <Text style={[type.eyebrow, { color: color.ink.muted, marginTop: space.x4, marginBottom: space.x2 }]}>{label}</Text>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', paddingVertical: space.x12, paddingHorizontal: space.x8 },
  btn: {
    height: touch.cta,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.x4,
  },
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.x4,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCompact: { minHeight: 34, paddingHorizontal: space.x3 },
  input: {
    height: touch.field,
    backgroundColor: color.bg.sunken,
    borderWidth: 1,
    borderColor: color.border.strong,
    borderRadius: radius.control,
    paddingHorizontal: space.x3,
    ...type.body,
    color: color.ink.hi,
  },
  feedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.x3,
    paddingVertical: space.x3,
    paddingHorizontal: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
    borderRadius: radius.chip,
  },
  feedDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  deltaChip: {
    borderRadius: radius.chip,
    paddingHorizontal: space.x2,
    paddingVertical: 2,
  },
});
