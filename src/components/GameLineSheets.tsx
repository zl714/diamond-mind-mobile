/* GameLineSheets — batting / pitching / fielding box-score line entry
   (views/games.js openBattingForm/openPitchingForm/openFieldingForm parity).
   RAW counters only — rates (1B, AVG, OBP, ERA, WHIP, Field%, ...) are always
   DERIVED on read via CT.stats, never entered here. Each sheet inserts a new
   line when `existing` is null, otherwise updates in place; a "Delete line"
   button removes immediately (matches the web modal — no second confirm,
   unlike the game-level cascade delete). */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip, Field } from '@/components/kit';
import { Sheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import * as haptics from '@/lib/haptics';
import { color, font, radius, space, touch, type } from '@/lib/theme';

type CounterSpec = { name: string; label: string };

function CounterGrid({
  specs,
  values,
  onChange,
}: {
  specs: CounterSpec[];
  values: Record<string, string>;
  onChange: (name: string, v: string) => void;
}) {
  return (
    <View style={styles.grid}>
      {specs.map((s) => (
        <View key={s.name} style={styles.gridCell}>
          <Text style={[type.label, { color: color.ink.secondary, marginBottom: 4 }]}>{s.label}</Text>
          <TextInput
            style={styles.counterInput}
            value={values[s.name] ?? ''}
            onChangeText={(t) => onChange(s.name, t)}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={color.ink.muted}
          />
        </View>
      ))}
    </View>
  );
}

function DeleteLineBtn({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.deleteBtn} accessibilityRole="button" accessibilityLabel="Delete line">
      <Text style={[type.label, { color: color.danger.text, fontFamily: font.sansSemiBold }]}>Delete line</Text>
    </Pressable>
  );
}

// Selectable roster options for a line's player chip row. `taken` excludes
// players who already have a line in this game (batting is 1-per-player;
// pitching/fielding allow re-selecting since the web form does too).
function playerOptions(existingId?: string, taken?: string[]): { value: string; label: string }[] {
  return CT.store
    .getPlayers()
    .filter((p: any) => !taken || taken.indexOf(p.id) < 0 || p.id === existingId)
    .map((p: any) => ({ value: p.id as string, label: p.name as string }));
}

// ---------------------------------------------------------------------------
// Batting
// ---------------------------------------------------------------------------
const BAT_SPECS: CounterSpec[] = [
  { name: 'ab', label: 'AB' }, { name: 'h', label: 'H' }, { name: 'b2', label: '2B' },
  { name: 'b3', label: '3B' }, { name: 'hr', label: 'HR' }, { name: 'bb', label: 'BB' },
  { name: 'hbp', label: 'HBP' }, { name: 'so', label: 'SO' }, { name: 'sf', label: 'SF' },
  { name: 'sb', label: 'SB' }, { name: 'cs', label: 'CS' }, { name: 'r', label: 'R' },
  { name: 'rbi', label: 'RBI' },
];

export function BattingLineSheet({
  visible,
  onClose,
  game,
  existing,
}: {
  visible: boolean;
  onClose: () => void;
  game: any;
  existing: any | null;
}) {
  const toast = useToast();
  const lines = CT.store.where('battingStatLines', 'gameId', game.id);
  const taken = lines.filter((l: any) => l.id !== existing?.id).map((l: any) => l.playerId);
  const opts = playerOptions(existing?.playerId, taken);
  // Plain local (not a bare `existing.id` property read) — with
  // experiments.reactCompiler on, the compiler hoists a raw `existing.id`
  // expression used inside an unguarded closure (like onDelete below) into
  // an unconditional memo-dependency check that runs on EVERY render, even
  // in "add new" mode where `existing` is null — crashing the whole sheet
  // before the coach can enter a single line. Deriving it once via optional
  // chaining keeps the closures null-safe regardless of compiler memoization.
  const existingId = existing?.id ?? null;

  const [playerId, setPlayerId] = useState(existing?.playerId ?? opts[0]?.value ?? '');
  const [pa, setPa] = useState(existing?.pa != null ? String(existing.pa) : '');
  const [qab, setQab] = useState(existing?.qab != null ? String(existing.qab) : '');
  const [counters, setCounters] = useState<Record<string, string>>(
    Object.fromEntries(BAT_SPECS.map((s) => [s.name, existing?.[s.name] != null ? String(existing[s.name]) : ''])),
  );

  if (!opts.length) return null;

  const onSave = () => {
    if (!playerId) {
      haptics.error();
      toast.show('Pick a batter.');
      return;
    }
    const data: any = {
      gameId: game.id,
      playerId,
      pa: pa === '' ? null : Number(pa) || 0,
      qab: qab === '' ? null : Number(qab) || 0,
    };
    BAT_SPECS.forEach((s) => {
      data[s.name] = counters[s.name] === '' ? 0 : Math.round(Number(counters[s.name]) || 0);
    });
    if (existingId) CT.store.update('battingStatLines', existingId, data);
    else CT.store.insert('battingStatLines', data);
    haptics.impactMedium();
    toast.show('Batting line saved');
    onClose();
  };

  const onDelete = () => {
    if (!existingId) return;
    CT.store.remove('battingStatLines', existingId);
    haptics.impactMedium();
    toast.show('Line deleted');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={existing ? 'Edit batting line' : 'Add batting line'} cta={existing ? 'Save line' : 'Add line'} onCta={onSave}>
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Batter</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
        {opts.map((o) => (
          <Chip key={o.value} label={o.label} compact active={playerId === o.value} onPress={() => setPlayerId(o.value)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: space.x3 }}>
        <View style={{ flex: 1 }}>
          <Field label="PA (optional)" value={pa} onChangeText={setPa} keyboardType="number-pad" help="Blank = derived (AB+BB+HBP+SF)." />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Quality AB (optional)" value={qab} onChangeText={setQab} keyboardType="number-pad" help="High-signal youth metric." />
        </View>
      </View>
      <CounterGrid specs={BAT_SPECS} values={counters} onChange={(n, v) => setCounters((prev) => ({ ...prev, [n]: v }))} />
      <Text style={[type.label, { color: color.ink.muted, marginBottom: space.x3 }]}>
        Singles, AVG, OBP, SLG, OPS and K%/BB% are derived from these counters — not entered.
      </Text>
      {existing ? <DeleteLineBtn onPress={onDelete} /> : null}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Pitching
// ---------------------------------------------------------------------------
const PIT_SPECS: CounterSpec[] = [
  { name: 'bf', label: 'BF' }, { name: 'pitches', label: 'Pitches' }, { name: 'strikes', label: 'Strikes' },
  { name: 'h', label: 'H' }, { name: 'r', label: 'R' }, { name: 'er', label: 'ER' },
  { name: 'bb', label: 'BB' }, { name: 'so', label: 'SO' }, { name: 'hbp', label: 'HBP' },
  { name: 'hr', label: 'HR' }, { name: 'firstPitchStrikes', label: 'FPS' }, { name: 'firstPitchPA', label: 'FPS PA' },
];
const DECISIONS = [
  { value: '', label: 'No decision' }, { value: 'W', label: 'Win' }, { value: 'L', label: 'Loss' },
  { value: 'S', label: 'Save' }, { value: 'H', label: 'Hold' }, { value: 'BS', label: 'Blown save' },
];

export function PitchingLineSheet({
  visible,
  onClose,
  game,
  existing,
}: {
  visible: boolean;
  onClose: () => void;
  game: any;
  existing: any | null;
}) {
  const toast = useToast();
  const opts = playerOptions(existing?.playerId);
  // See BattingLineSheet's `existingId` comment: keep raw `existing.id`
  // property reads out of unguarded closures/initializers so the React
  // Compiler's memo-dependency extraction can't dereference a null `existing`.
  const existingId = existing?.id ?? null;

  const [playerId, setPlayerId] = useState(existing?.playerId ?? opts[0]?.value ?? '');
  const [outs, setOuts] = useState(existing?.outs != null ? String(existing.outs) : '');
  const [decision, setDecision] = useState<string>((existingId && game.decisions?.[existingId]) || '');
  const [counters, setCounters] = useState<Record<string, string>>(
    Object.fromEntries(PIT_SPECS.map((s) => [s.name, existing?.[s.name] != null ? String(existing[s.name]) : ''])),
  );

  if (!opts.length) return null;

  const onSave = () => {
    if (!playerId) {
      haptics.error();
      toast.show('Pick a pitcher.');
      return;
    }
    const data: any = { gameId: game.id, playerId, outs: outs === '' ? 0 : Math.round(Number(outs) || 0) };
    PIT_SPECS.forEach((s) => {
      data[s.name] = counters[s.name] === '' ? 0 : Math.round(Number(counters[s.name]) || 0);
    });
    const saved = existingId ? CT.store.update('pitchingAppearances', existingId, data) : CT.store.insert('pitchingAppearances', data);
    const nextDecisions = Object.assign({}, game.decisions);
    if (decision) nextDecisions[saved.id] = decision;
    else delete nextDecisions[saved.id];
    CT.store.update('games', game.id, { decisions: nextDecisions });
    haptics.impactMedium();
    toast.show('Pitching outing saved');
    onClose();
  };

  const onDelete = () => {
    if (!existingId) return;
    CT.store.remove('pitchingAppearances', existingId);
    const nextDecisions = Object.assign({}, game.decisions);
    delete nextDecisions[existingId];
    CT.store.update('games', game.id, { decisions: nextDecisions });
    haptics.impactMedium();
    toast.show('Outing deleted');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={existing ? 'Edit pitching outing' : 'Add pitching outing'} cta={existing ? 'Save outing' : 'Add outing'} onCta={onSave}>
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Pitcher</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
        {opts.map((o) => (
          <Chip key={o.value} label={o.label} compact active={playerId === o.value} onPress={() => setPlayerId(o.value)} />
        ))}
      </View>
      <Field label="Outs recorded (3 outs = 1 inning)" value={outs} onChangeText={setOuts} keyboardType="number-pad" help="e.g. 6 = 2.0 IP." />
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Decision</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
        {DECISIONS.map((d) => (
          <Chip key={d.value || 'none'} label={d.label} compact active={decision === d.value} onPress={() => setDecision(d.value)} />
        ))}
      </View>
      <CounterGrid specs={PIT_SPECS} values={counters} onChange={(n, v) => setCounters((prev) => ({ ...prev, [n]: v }))} />
      <Text style={[type.label, { color: color.ink.muted, marginBottom: space.x3 }]}>
        IP, ERA, WHIP, K/9, Strike% and FPS% are derived from these counters. Finalize the game to log this outing to Pitch Smart.
      </Text>
      {existing ? <DeleteLineBtn onPress={onDelete} /> : null}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Fielding
// ---------------------------------------------------------------------------
const FLD_SPECS: CounterSpec[] = [
  { name: 'po', label: 'PO' }, { name: 'a', label: 'A' }, { name: 'e', label: 'E' },
];

export function FieldingLineSheet({
  visible,
  onClose,
  game,
  existing,
}: {
  visible: boolean;
  onClose: () => void;
  game: any;
  existing: any | null;
}) {
  const toast = useToast();
  const opts = playerOptions(existing?.playerId);
  // See BattingLineSheet's `existingId` comment.
  const existingId = existing?.id ?? null;

  const [playerId, setPlayerId] = useState(existing?.playerId ?? opts[0]?.value ?? '');
  const [position, setPosition] = useState(existing?.position ?? '');
  const [counters, setCounters] = useState<Record<string, string>>(
    Object.fromEntries(FLD_SPECS.map((s) => [s.name, existing?.[s.name] != null ? String(existing[s.name]) : ''])),
  );

  if (!opts.length) return null;

  const onSave = () => {
    if (!playerId) {
      haptics.error();
      toast.show('Pick a fielder.');
      return;
    }
    const data: any = { gameId: game.id, playerId, position };
    FLD_SPECS.forEach((s) => {
      data[s.name] = counters[s.name] === '' ? 0 : Math.round(Number(counters[s.name]) || 0);
    });
    if (existingId) CT.store.update('fieldingStatLines', existingId, data);
    else CT.store.insert('fieldingStatLines', data);
    haptics.impactMedium();
    toast.show('Fielding line saved');
    onClose();
  };

  const onDelete = () => {
    if (!existingId) return;
    CT.store.remove('fieldingStatLines', existingId);
    haptics.impactMedium();
    toast.show('Line deleted');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={existing ? 'Edit fielding line' : 'Add fielding line'} cta={existing ? 'Save line' : 'Add line'} onCta={onSave}>
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Fielder</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
        {opts.map((o) => (
          <Chip key={o.value} label={o.label} compact active={playerId === o.value} onPress={() => setPlayerId(o.value)} />
        ))}
      </View>
      <Field label="Position" value={position} onChangeText={setPosition} placeholder="e.g. Shortstop" />
      <CounterGrid specs={FLD_SPECS} values={counters} onChange={(n, v) => setCounters((prev) => ({ ...prev, [n]: v }))} />
      <Text style={[type.label, { color: color.ink.muted, marginBottom: space.x3 }]}>
        Fielding% (reliability, not a ranking) is derived from PO/A/E.
      </Text>
      {existing ? <DeleteLineBtn onPress={onDelete} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x2 },
  gridCell: { width: '30%' },
  counterInput: {
    height: touch.min,
    backgroundColor: color.bg.sunken,
    borderWidth: 1,
    borderColor: color.border.strong,
    borderRadius: radius.control,
    paddingHorizontal: space.x2,
    textAlign: 'center',
    ...type.body,
    color: color.ink.hi,
  },
  deleteBtn: {
    alignSelf: 'flex-start',
    minHeight: touch.min,
    justifyContent: 'center',
    marginBottom: space.x2,
  },
});
