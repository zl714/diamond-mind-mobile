/* haptics.ts — the ONE haptics map (one haptic per gesture, never on scroll or
   passive events). Import these named intents instead of calling expo-haptics
   directly so the budget stays enforceable. */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const noopOnWeb = Platform.OS === 'web';

function safe(fn: () => Promise<unknown>) {
  if (noopOnWeb) return;
  fn().catch(() => { /* haptics are best-effort */ });
}

/** tab/segment change, wizard step, rpe/pain chip */
export const selection = () => safe(() => Haptics.selectionAsync());

/** sheet open, checklist toggle, ring-sweep landing, Mound touch-down */
export const impactLight = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

/** primary saves: session, assessment, check-in, finalize, program create */
export const impactMedium = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));

/** generator reveal settle, import complete, assessment complete */
export const success = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

/** Pitch Smart hard-block tap, validation failure, player delete */
export const error = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
