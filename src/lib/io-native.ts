/* io-native.ts — native wrapper around core/io-core.js (the pure envelope
   logic). Export: write JSON to cache → share sheet. Import: document picker →
   read → CT.ioCore.prepareImport (v4/v3 direct, v2 via CT.migrate, rejects
   single-player exports) → caller confirms counts → CT.store.importAll.
   Works fully offline (airplane mode) — no network anywhere. */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import CT from '@/core';

export type ImportPrepared = {
  data: any;
  from: string; // 'v4' | 'v3' | 'v2'
  counts: { key: string; label: string; count: number }[];
};

/** Export ALL data (v4 envelope) via the system share sheet. */
export async function exportAll(): Promise<{ filename: string } | null> {
  const { payload, filename } = CT.ioCore.buildExport();
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.write(JSON.stringify(payload, null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export Diamond Mind data' });
    return { filename };
  }
  return null;
}

/** Export ONE player + all cascaded rows ({scope:'player'}) via share sheet. */
export async function exportPlayer(playerId: string): Promise<{ filename: string } | null> {
  const built = CT.ioCore.buildPlayerExport(playerId);
  if (!built) return null;
  const file = new File(Paths.cache, built.filename);
  if (file.exists) file.delete();
  file.write(JSON.stringify(built.payload, null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export player data' });
    return { filename: built.filename };
  }
  return null;
}

/** Pick + validate an import file. Throws Error with a user-facing message on
    bad files. Returns null when the picker was cancelled. The caller shows the
    per-collection count confirm, then calls commitImport(prepared). */
export async function pickImport(): Promise<ImportPrepared | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/json', 'public.json'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets || !res.assets.length) return null;
  const raw = await new File(res.assets[0].uri).text();
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Not a Diamond Mind export.');
  }
  const prepared = CT.ioCore.prepareImport(parsed); // throws on bad files
  return { data: prepared.data, from: prepared.from, counts: CT.ioCore.countRows(prepared.data) };
}

/** REPLACES everything with the prepared file contents. */
export function commitImport(prepared: ImportPrepared): void {
  CT.store.importAll(prepared.data);
}
