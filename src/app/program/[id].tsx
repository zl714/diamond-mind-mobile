/* program/[id] — program detail push screen (web views/programs.js detail
   parity). Source pill, structured description (why-line callout + SAFETY
   rows), grouped week × day read grid (identical consecutive weeks collapse),
   pinned Assign CTA. Unknown id → toast + back (web parity). */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ClipboardX, Pencil, Trash2 } from 'lucide-react-native';

import { Card, EmptyState, Eyebrow, PillBadge } from '@/components/kit';
import { AssignSheet, WeekGrid } from '@/components/stage3-kit';
import { ConfirmSheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import * as haptics from '@/lib/haptics';
import dP from '@/lib/derive-programs';
import { useStore, CT } from '@/lib/useStore';
import { color, font, radius, space, type } from '@/lib/theme';

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [assignOpen, setAssignOpen] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const program = useStore((ct) => ct.store.getById('programs', id));

  useEffect(() => {
    if (!program) {
      toast.show('Program not found.');
      const t = setTimeout(() => router.back(), 400);
      return () => clearTimeout(t);
    }
  }, [program]);

  if (!program) {
    return <EmptyState icon={ClipboardX} title="Program not found" msg="Returning to Train…" />;
  }

  const groups = dP.weekGroups(program);
  const wkNow = program.weeks ? Math.max(0, Math.min(program.weeks - 1, groups.length ? 0 : 0)) : 0;
  const openIndex = groups.findIndex((g: any) => wkNow >= g.from && wkNow <= g.to);
  const parts = dP.descriptionParts(program.description);

  return (
    <>
      <Stack.Screen
        options={{
          title: program.name,
          headerRight: () =>
            program.source !== 'generated' ? (
              <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/program-builder', params: { id: program.id } })}>
                <Pencil size={20} color={color.accent.text} strokeWidth={1.75} />
              </Pressable>
            ) : null,
        }}
      />
      <ScrollView contentContainerStyle={styles.wrap}>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={[type.h3, { color: color.ink.hi }]}>{program.name}</Text>
              <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>
                {program.type} · {program.weeks}w × {Math.max(1, program.daysPerWeek || 1)}d
              </Text>
            </View>
            {program.source === 'generated' ? <PillBadge label="Generated" tone="accent" /> : null}
          </View>
          {program.clinicianRequired ? (
            <View style={{ marginTop: space.x3 }}>
              <PillBadge label="Clinician supervision required" tone="danger" />
            </View>
          ) : null}
        </Card>

        {parts.why ? (
          <Card style={{ backgroundColor: color.accent.wash, borderColor: color.accent.soft }}>
            <Text style={[type.sm, { color: color.ink.body, fontFamily: font.sansMedium }]}>{parts.why.replace(/^Why this program:\s*/, '')}</Text>
          </Card>
        ) : null}

        {parts.safety.length ? (
          <Card style={{ backgroundColor: color.danger.soft, borderColor: color.danger.border }}>
            <Eyebrow>Safety</Eyebrow>
            {parts.safety.map((s: string, i: number) => (
              <Text key={i} style={[type.sm, { color: color.danger.text, marginTop: space.x1 }]}>
                {s}
              </Text>
            ))}
          </Card>
        ) : null}

        {parts.rest ? (
          <Card>
            <Text style={[type.sm, { color: color.ink.body }]}>{parts.rest}</Text>
          </Card>
        ) : null}

        <Text style={[type.h4, { color: color.ink.hi, marginTop: space.x2 }]}>Schedule</Text>
        <WeekGrid groups={groups} openIndex={openIndex >= 0 ? openIndex : 0} />

        {!program.archived ? (
          <Pressable onPress={() => setConfirmArchive(true)} style={styles.archiveRow}>
            <Trash2 size={16} color={color.danger.text} strokeWidth={1.75} />
            <Text style={[type.sm, { color: color.danger.text }]}>Archive program</Text>
          </Pressable>
        ) : (
          <PillBadge label="Archived" tone="neutral" />
        )}
        <View style={{ height: space.x16 }} />
      </ScrollView>
      <View style={styles.ctaWrap}>
        <Pressable onPress={() => setAssignOpen(true)} style={styles.assignBtn} accessibilityRole="button">
          <Text style={[type.h4, { color: '#FFFFFF' }]}>Assign</Text>
        </Pressable>
      </View>
      <AssignSheet program={program} visible={assignOpen} onClose={() => setAssignOpen(false)} />
      <ConfirmSheet
        visible={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        title="Archive program"
        confirmLabel="Archive"
        onConfirm={() => {
          CT.store.update('programs', program.id, { archived: true });
          setConfirmArchive(false);
          haptics.impactMedium();
          toast.show('Program archived');
        }}>
        <Text style={[type.body, { color: color.ink.body }]}>
          Archiving hides {program.name} from the program list. Existing assignments and logged history are unaffected.
        </Text>
      </ConfirmSheet>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3, paddingBottom: space.x10 },
  archiveRow: { flexDirection: 'row', alignItems: 'center', gap: space.x2, paddingVertical: space.x3 },
  ctaWrap: { position: 'absolute', left: space.x4, right: space.x4, bottom: space.x4 },
  assignBtn: {
    height: 52,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.accent.text,
  },
});
