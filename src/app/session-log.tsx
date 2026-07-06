/* session-log.tsx — stage-1 STUB of the core <15s surface. The Mound opens it
   as a native formSheet. Stage 2 replaces this with the full program/lesson
   modes, live pitchsmart.evaluate readout and the hard-block save. */
import { router } from 'expo-router';
import { PencilLine } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { color, radius, space, touch, type } from '@/lib/theme';

export default function SessionLogSheet() {
  return (
    <View style={styles.wrap}>
      <View style={styles.grabber} />
      <View style={styles.body}>
        <PencilLine size={32} color={color.accent.text} strokeWidth={1.75} />
        <Text style={[type.h3, { color: color.ink.hi, marginTop: space.x3 }]}>Log session</Text>
        <Text style={[type.body, { color: color.ink.secondary, textAlign: 'center', marginTop: space.x2 }]}>
          The full session-log sheet (lesson mode, program checklist, live Pitch Smart readout
          with hard-block) ships in stage 2.
        </Text>
      </View>
      <Pressable style={styles.cta} onPress={() => router.back()}>
        <Text style={[type.h4, { color: '#FFFFFF' }]}>Close</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: color.surface.card, padding: space.x5 },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: color.border.strong,
    marginBottom: space.x4,
  },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.x4 },
  cta: {
    height: touch.cta,
    borderRadius: radius.control,
    backgroundColor: color.accent.text,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.x4,
  },
});
