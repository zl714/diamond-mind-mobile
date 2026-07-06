/* LogOutingSheet — quick manual workload-log entry (views/armsafety.js
   openLog parity). WorkloadLog is APPEND-ONLY: this always inserts a new
   record, never edits an existing one. */
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Chip, Field } from '@/components/kit';
import { Sheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import * as haptics from '@/lib/haptics';
import { color, space, type } from '@/lib/theme';

const TYPES = ['game', 'bullpen', 'practice', 'long-toss'];

export function LogOutingSheet({ visible, onClose, player }: { visible: boolean; onClose: () => void; player: any }) {
  const toast = useToast();
  const [date, setDate] = useState(CT.todayISO());
  const [outingType, setOutingType] = useState('bullpen');
  const [pitches, setPitches] = useState('');
  const [outs, setOuts] = useState('0');
  const [rpe, setRpe] = useState('');

  const onSave = () => {
    if (!date) {
      haptics.error();
      toast.show('Date is required.');
      return;
    }
    CT.store.append('workloadLogs', {
      playerId: player.id,
      date,
      type: outingType,
      pitches: pitches ? Number(pitches) || 0 : 0,
      outs: outs ? Number(outs) || 0 : 0,
      rpe: rpe ? Number(rpe) || null : null,
    });
    haptics.impactMedium();
    toast.show('Outing logged');
    setPitches('');
    setOuts('0');
    setRpe('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={`Log outing — ${player.name}`} cta="Log outing" onCta={onSave}>
      <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />
      <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x2 }]}>Type</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
        {TYPES.map((t) => (
          <Chip
            key={t}
            label={t}
            compact
            active={outingType === t}
            onPress={() => {
              haptics.selection();
              setOutingType(t);
            }}
          />
        ))}
      </View>
      <Field label="Pitches" value={pitches} onChangeText={setPitches} keyboardType="number-pad" help="Throw-only days can be 0." />
      <Field label="Outs recorded (IP × 3)" value={outs} onChangeText={setOuts} keyboardType="number-pad" />
      <Field label="RPE (1–10, optional)" value={rpe} onChangeText={setRpe} keyboardType="number-pad" />
    </Sheet>
  );
}
