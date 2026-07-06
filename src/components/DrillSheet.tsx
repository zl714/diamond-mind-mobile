/* DrillSheet — add/edit a drill (web drill-library.js CRUD sheet parity).
   Name, category (5 single-select chips), description, video URL (http/https
   only survives the model boundary), equipment (comma list). Delete shows a
   usage-count warning when programs reference the drill. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Chip, Field } from '@/components/kit';
import { ConfirmSheet, Sheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import CT from '@/core';
import dP from '@/lib/derive-programs';
import * as haptics from '@/lib/haptics';
import { color, space, type } from '@/lib/theme';

export function DrillSheet({ drill, visible, onClose }: { drill: any | null; visible: boolean; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(drill?.name || '');
  const [category, setCategory] = useState(drill?.category || 'hitting');
  const [description, setDescription] = useState(drill?.description || '');
  const [videoUrl, setVideoUrl] = useState(drill?.videoUrl || '');
  const [equipment, setEquipment] = useState((drill?.equipment || []).join(', '));
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset local state whenever a different drill (or "new") opens.
  const key = drill?.id || 'new';
  const [openKey, setOpenKey] = useState(key);
  if (openKey !== key) {
    setOpenKey(key);
    setName(drill?.name || '');
    setCategory(drill?.category || 'hitting');
    setDescription(drill?.description || '');
    setVideoUrl(drill?.videoUrl || '');
    setEquipment((drill?.equipment || []).join(', '));
  }

  const onSave = () => {
    if (!name.trim()) {
      haptics.error();
      toast.show('Name is required.');
      return;
    }
    const data = {
      name: name.trim(),
      category,
      description: description.trim(),
      videoUrl: videoUrl.trim() || null,
      equipment: dP.parseEquipment(equipment),
    };
    if (drill) CT.store.update('drills', drill.id, data);
    else CT.store.insert('drills', data);
    haptics.impactMedium();
    toast.show(drill ? 'Drill updated' : 'Drill added');
    onClose();
  };

  const usage = drill ? dP.usageCount(drill.id) : 0;

  return (
    <>
      <Sheet visible={visible} onClose={onClose} title={drill ? 'Edit drill' : 'Add drill'} cta="Save drill" onCta={onSave}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Tee Contact-Point Ladder" />
        <Text style={[type.label, { color: color.ink.secondary, marginBottom: space.x1 }]}>Category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x2, marginBottom: space.x3 }}>
          {CT.model.DRILL_CATEGORIES.map((c: string) => (
            <Chip
              key={c}
              label={CT.model.DRILL_CATEGORY_LABELS[c] || c}
              active={category === c}
              compact
              onPress={() => {
                haptics.selection();
                setCategory(c);
              }}
            />
          ))}
        </View>
        <Field label="Description" value={description} onChangeText={setDescription} multiline />
        <Field label="Video URL (optional)" value={videoUrl} onChangeText={setVideoUrl} keyboardType="url" placeholder="https://…" />
        <Field label="Equipment (comma-separated)" value={equipment} onChangeText={setEquipment} placeholder="Tee, Balls" />
        {drill ? (
          <Pressable onPress={() => setConfirmDelete(true)} style={{ paddingVertical: space.x3 }}>
            <Text style={[type.sm, { color: color.danger.text }]}>Delete drill{usage ? ` (used in ${usage} program${usage === 1 ? '' : 's'})` : ''}</Text>
          </Pressable>
        ) : null}
      </Sheet>
      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete drill"
        confirmLabel="Delete"
        onConfirm={() => {
          if (drill) CT.store.remove('drills', drill.id);
          setConfirmDelete(false);
          haptics.error();
          toast.show('Drill deleted');
          onClose();
        }}>
        <Text style={[type.body, { color: color.ink.body }]}>
          {usage
            ? `This drill is referenced by ${usage} program${usage === 1 ? '' : 's'}. Deleting it leaves a "missing drill" placeholder there.`
            : 'This drill isn’t used by any stored program.'}
        </Text>
      </ConfirmSheet>
    </>
  );
}
