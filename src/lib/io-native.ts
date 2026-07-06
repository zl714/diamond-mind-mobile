/* io-native.ts — native wrapper around core/io-core.js (the pure envelope
   logic). Export: write JSON to cache → share sheet. Import: document picker →
   read → CT.ioCore.prepareImport (v4/v3 direct, v2 via CT.migrate, rejects
   single-player exports) → caller confirms counts → CT.store.importAll.
   Works fully offline (airplane mode) — no network anywhere.

   WEB: expo-file-system has no web implementation (File/Paths throw/no-op),
   and expo-document-picker's web shim opens the native file dialog via
   `input.dispatchEvent(new MouseEvent('click'))` — an UNTRUSTED synthetic
   event browsers silently refuse to honor for <input type=file>, so the
   picker promise never resolves. Both export and import get a real,
   browser-native implementation instead (Blob download / <input> .click()
   from a real user gesture) rather than the native-only expo APIs. */
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import CT from '@/core';

export type ImportPrepared = {
  data: any;
  from: string; // 'v4' | 'v3' | 'v2'
  counts: { key: string; label: string; count: number }[];
};

/** Browser download of a JSON payload via a temporary object-URL <a> click —
    the standard "save a generated file" pattern; works with no server. */
function webDownloadJSON(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Real (trusted) <input type=file> picker for the web build. Resolves the
    picked file's text, or null if the user picks nothing before navigating
    away. Must be invoked synchronously from a real click handler (no `await`
    before the `input.click()` call) so the browser treats it as user-
    initiated and actually opens the dialog. */
function webPickJSONText(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (input.parentNode) document.body.removeChild(input);
      if (!f) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.readAsText(f);
    };
    document.body.appendChild(input);
    input.click(); // real click(), NOT dispatchEvent — see file header.
  });
}

/** Export ALL data (v4 envelope) via the system share sheet (native) or a
    browser download (web). */
export async function exportAll(): Promise<{ filename: string } | null> {
  const { payload, filename } = CT.ioCore.buildExport();
  if (Platform.OS === 'web') {
    webDownloadJSON(filename, payload);
    return { filename };
  }
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.write(JSON.stringify(payload, null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export Diamond Mind data' });
    return { filename };
  }
  return null;
}

/** Export ONE player + all cascaded rows ({scope:'player'}) via share sheet
    (native) or a browser download (web). */
export async function exportPlayer(playerId: string): Promise<{ filename: string } | null> {
  const built = CT.ioCore.buildPlayerExport(playerId);
  if (!built) return null;
  if (Platform.OS === 'web') {
    webDownloadJSON(built.filename, built.payload);
    return { filename: built.filename };
  }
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
  let raw: string | null;
  if (Platform.OS === 'web') {
    raw = await webPickJSONText();
    if (raw == null) return null;
  } else {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/json', 'public.json'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets || !res.assets.length) return null;
    raw = await new File(res.assets[0].uri).text();
  }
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
