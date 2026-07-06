/* Settings — COMPLETE in stage 1 so the owner's real web export loads day one.
   Org/coach names, Export all (v4 envelope → share sheet), Import (document
   picker → io-core validation → per-collection count confirm → importAll),
   Start fresh (double-confirm), About (schemaVersion / RULES_VERSION /
   drillSeedVersion in mono).

   NOTE: react-native's `Alert.alert` has NO web implementation (Alert.js only
   branches on Platform.OS === 'ios' | 'android' — on web it is a silent
   no-op). This screen's confirm/error UI used Alert.alert exclusively, so on
   the Expo web build Export showed no error feedback and Import's "This
   REPLACES everything..." confirmation (the only place that calls
   io.commitImport) never appeared at all — the picked file was parsed but
   never committed. Confirms now use the app's own cross-platform ConfirmSheet
   (RN Modal) and errors use the toast, both of which render identically on
   web, iOS and Android. */
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';

import CT from '@/core';
import { Card, Eyebrow, Num } from '@/components/ui';
import { ConfirmSheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import * as haptics from '@/lib/haptics';
import * as io from '@/lib/io-native';
import type { ImportPrepared } from '@/lib/io-native';
import { useStore } from '@/lib/useStore';
import { color, radius, space, touch, type } from '@/lib/theme';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={[type.body, { color: color.ink.body }]}>{label}</Text>
      {children}
    </View>
  );
}

function Button({
  label,
  onPress,
  tone = 'primary',
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'ghost' | 'danger';
}) {
  const bg = tone === 'primary' ? color.accent.text : tone === 'danger' ? color.danger.fill : color.surface.chip;
  const fg = tone === 'ghost' ? color.ink.strong : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: pressed ? 0.85 : 1 }]}>
      <Text style={[type.h4, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const settings = useStore((ct) => ct.store.getSettings());
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [importPrepared, setImportPrepared] = useState<ImportPrepared | null>(null);
  // 0 = closed, 1 = first "Start fresh" confirm, 2 = final "Erase everything?" confirm.
  const [startFreshStep, setStartFreshStep] = useState<0 | 1 | 2>(0);

  const onExport = async () => {
    try {
      setBusy(true);
      const res = await io.exportAll();
      if (res) haptics.success();
    } catch (e: any) {
      haptics.error();
      toast.show(e?.message || 'Export failed — could not export.');
    } finally {
      setBusy(false);
    }
  };

  const onImport = async () => {
    try {
      setBusy(true);
      const prepared = await io.pickImport();
      if (!prepared) return; // cancelled
      setImportPrepared(prepared);
    } catch (e: any) {
      haptics.error();
      toast.show(e?.message || 'Import failed — invalid file.');
    } finally {
      setBusy(false);
    }
  };

  const onConfirmImport = () => {
    if (!importPrepared) return;
    try {
      io.commitImport(importPrepared);
      haptics.success();
      toast.show(`Imported — ${importPrepared.data.players?.length || 0} players + all data loaded.`);
    } catch (e: any) {
      haptics.error();
      toast.show(e?.message || 'Import failed — invalid file.');
    } finally {
      setImportPrepared(null);
    }
  };

  const onEraseEverything = () => {
    CT.store.clearAll();
    CT.seeds.ensure(); // reseed the canonical drill library
    haptics.error();
    toast.show('All data erased — drill library reseeded.');
    setStartFreshStep(0);
  };

  const importLines = importPrepared ? importPrepared.counts.map((c) => `${c.count}  ${c.label}`).join('\n') : '';
  const importNote =
    importPrepared?.from === 'v2' ? '\n\nLegacy Coach Tracker (v2) file — it will be upgraded on import.' : '';

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Card>
        <Eyebrow>Organization</Eyebrow>
        <TextInput
          style={styles.input}
          placeholder="Organization name"
          placeholderTextColor={color.ink.muted}
          defaultValue={settings.orgName}
          onEndEditing={(e) => CT.store.updateSettings({ orgName: e.nativeEvent.text })}
        />
        <TextInput
          style={styles.input}
          placeholder="Coach name"
          placeholderTextColor={color.ink.muted}
          defaultValue={settings.coachName}
          onEndEditing={(e) => CT.store.updateSettings({ coachName: e.nativeEvent.text })}
        />
      </Card>

      <Card>
        <Eyebrow>Data</Eyebrow>
        <View style={{ gap: space.x2, marginTop: space.x3 }}>
          <Button label={busy ? 'Working…' : 'Export all data'} onPress={onExport} />
          <Button label="Import (replaces everything)" onPress={onImport} tone="ghost" />
          <Button label="Start fresh" onPress={() => setStartFreshStep(1)} tone="danger" />
        </View>
        <Text style={[type.label, { color: color.ink.muted, marginTop: space.x3 }]}>
          Accepts Diamond Mind v4/v3 exports and legacy Coach Tracker v2 files. Single-player
          exports cannot be imported here.
        </Text>
      </Card>

      <Card>
        <Eyebrow>About</Eyebrow>
        <Row label="Schema version">
          <Num mono>{CT.store.SCHEMA_VERSION}</Num>
        </Row>
        <Row label="Generator rules">
          <Num mono>{CT.generatorData.RULES_VERSION}</Num>
        </Row>
        <Row label="Drill seed version">
          <Num mono>{String(settings.drillSeedVersion ?? '—')}</Num>
        </Row>
        <Row label="Storage key">
          <Text style={[type.data, { fontFamily: 'GeistMono_400Regular', color: color.ink.secondary }]}>
            {CT.store.KEY}
          </Text>
        </Row>
      </Card>

      <ConfirmSheet
        visible={!!importPrepared}
        onClose={() => setImportPrepared(null)}
        title="Import data"
        confirmLabel="Replace & import"
        onConfirm={onConfirmImport}>
        <Text style={[type.body, { color: color.ink.body }]}>
          This REPLACES everything currently in Diamond Mind with the file contents:
        </Text>
        <Text style={[type.data, { color: color.ink.body, marginTop: space.x2 }]}>
          {importLines || 'No records found in this file.'}
          {importNote}
        </Text>
        <Text style={[type.label, { color: color.ink.muted, marginTop: space.x2 }]}>
          Export a backup first if you want one.
        </Text>
      </ConfirmSheet>

      <ConfirmSheet
        visible={startFreshStep === 1}
        onClose={() => setStartFreshStep(0)}
        title="Start fresh"
        confirmLabel="Continue"
        onConfirm={() => setStartFreshStep(2)}>
        <Text style={[type.body, { color: color.ink.body }]}>
          Erase ALL players, sessions, games, drills, and programs? This cannot be undone — export
          a backup first if you want one.
        </Text>
      </ConfirmSheet>

      <ConfirmSheet
        visible={startFreshStep === 2}
        onClose={() => setStartFreshStep(0)}
        title="Erase everything?"
        confirmLabel="Erase everything"
        onConfirm={onEraseEverything}>
        <Text style={[type.body, { color: color.ink.body }]}>Last chance — this wipes the device copy.</Text>
      </ConfirmSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  input: {
    height: touch.field,
    backgroundColor: color.bg.sunken,
    borderWidth: 1,
    borderColor: color.border.strong,
    borderRadius: radius.control,
    paddingHorizontal: space.x3,
    marginTop: space.x3,
    ...type.body,
    color: color.ink.hi,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  btn: {
    height: touch.cta,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
