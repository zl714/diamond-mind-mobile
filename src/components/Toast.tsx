/* Toast — global toast host pinned above the tab bar. One toast at a time
   (web ui.toast parity), optional action chip (e.g. "UNDO" for the 10-minute
   player-delete window). Mounted once in the root layout; screens call
   useToast().show(message, { label, onPress, duration }). */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { color, font, radius, shadow, space, type } from '@/lib/theme';

type ToastAction = { label: string; onPress: () => void };
type ToastState = { msg: string; action?: ToastAction } | null;

const ToastCtx = createContext<{ show: (msg: string, opts?: ToastAction & { duration?: number }) => void }>({
  show: () => {},
});

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setToast(null));
  }, [opacity]);

  const show = useCallback(
    (msg: string, opts?: ToastAction & { duration?: number }) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ msg, action: opts?.label ? { label: opts.label, onPress: opts.onPress } : undefined });
      Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
      timer.current = setTimeout(hide, opts?.duration ?? (opts?.label ? 8000 : 3500));
    },
    [hide, opacity],
  );

  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      {toast ? (
        <Animated.View style={[styles.toast, { opacity }]} pointerEvents="box-none">
          <Text style={[type.sm, { color: '#F8FAFC', flexShrink: 1 }]}>{toast.msg}</Text>
          {toast.action ? (
            <Pressable
              hitSlop={8}
              onPress={() => {
                toast.action?.onPress();
                hide();
              }}>
              <Text style={styles.action}>{toast.action.label}</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </ToastCtx.Provider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: space.x4,
    right: space.x4,
    bottom: 108, // pinned above the tab bar + mound
    backgroundColor: color.chart.tooltipBg, // the one dark survivor
    borderRadius: radius.card,
    paddingHorizontal: space.x4,
    paddingVertical: space.x3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.x3,
    ...shadow.pop,
  },
  action: {
    fontFamily: font.sansSemiBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: '#7DD8FF', // readable accent on dark ink — non-text-on-white context
  },
});
