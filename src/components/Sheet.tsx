/* Sheet + ConfirmSheet — in-screen bottom sheets built on RN Modal (no
   @gorhom/bottom-sheet, per spec). 20px top radius, 36×5 grab handle, scrim,
   pinned 52px full-width primary CTA above the safe area, tap-scrim or Cancel
   to dismiss, impactLight on open. Destructive confirms put the danger action
   top-LEFT (out of the thumb zone) and cancel bottom full-width. */
import { useEffect, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as haptics from '@/lib/haptics';
import { color, radius, shadow, space, touch, type } from '@/lib/theme';

export function Sheet({
  visible,
  onClose,
  title,
  children,
  cta,
  ctaDisabled,
  ctaTone = 'primary',
  onCta,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  cta?: string;
  ctaDisabled?: boolean;
  ctaTone?: 'primary' | 'danger';
  onCta?: () => void;
}) {
  useEffect(() => {
    if (visible) haptics.impactLight();
  }, [visible]);
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Dismiss" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav} pointerEvents="box-none">
        <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, space.x4) }]}>
          <View style={styles.grabber} />
          <Text style={[type.h3, { color: color.ink.hi, marginBottom: space.x3 }]}>{title}</Text>
          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingBottom: space.x3 }}
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {cta ? (
            <Pressable
              accessibilityRole="button"
              disabled={ctaDisabled}
              onPress={onCta}
              style={({ pressed }) => [
                styles.cta,
                {
                  backgroundColor: ctaDisabled
                    ? color.border.strong
                    : ctaTone === 'danger'
                      ? color.danger.fill
                      : pressed
                        ? color.accent.pressed
                        : color.accent.text,
                },
              ]}>
              <Text style={[type.h4, { color: '#FFFFFF' }]}>{cta}</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={onClose} style={styles.cancel} accessibilityRole="button">
            <Text style={[type.h4, { color: color.ink.secondary }]}>Cancel</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Destructive confirm: danger action top-LEFT, cancel bottom full-width. */
export function ConfirmSheet({
  visible,
  onClose,
  title,
  confirmLabel,
  onConfirm,
  confirmDisabled,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  confirmLabel: string;
  onConfirm: () => void;
  confirmDisabled?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (visible) haptics.impactLight();
  }, [visible]);
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Dismiss" />
      <View style={styles.kav} pointerEvents="box-none">
        <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, space.x4) }]}>
          <View style={styles.grabber} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.x3 }}>
            <Pressable
              accessibilityRole="button"
              disabled={confirmDisabled}
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.dangerBtn,
                { opacity: confirmDisabled ? 0.4 : pressed ? 0.85 : 1 },
              ]}>
              <Text style={[type.h4, { color: '#FFFFFF' }]}>{confirmLabel}</Text>
            </Pressable>
            <Text style={[type.h4, { color: color.ink.hi, flexShrink: 1, textAlign: 'right' }]}>{title}</Text>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: space.x3 }}>
            {children}
          </ScrollView>
          <Pressable onPress={onClose} style={[styles.cta, { backgroundColor: color.surface.chip }]} accessibilityRole="button">
            <Text style={[type.h4, { color: color.ink.strong }]}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.scrim },
  kav: { flex: 1, justifyContent: 'flex-end' },
  panel: {
    backgroundColor: color.surface.card,
    borderTopLeftRadius: radius.sheetTop,
    borderTopRightRadius: radius.sheetTop,
    paddingHorizontal: space.x5,
    paddingTop: space.x2,
    maxHeight: '88%',
    ...shadow.modal,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: color.border.strong,
    marginBottom: space.x4,
  },
  cta: {
    height: touch.cta,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    height: touch.cta,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.x1,
  },
  dangerBtn: {
    height: touch.min,
    paddingHorizontal: space.x4,
    borderRadius: radius.control,
    backgroundColor: color.danger.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
