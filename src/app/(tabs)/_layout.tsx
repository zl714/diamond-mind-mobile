/* Tab shell — B's IA with A's Mound center slot:
   [Home] [Roster] [⬤ THE MOUND] [Train] [Season]
   Active: icon brand cyan (non-text chrome) + label accent.text. Labels always
   visible (sunlight legibility). Selection haptic on tab change. */
import { Tabs, router } from 'expo-router';
import { Bell, ClipboardList, House, PencilLine, Settings, Trophy, Users } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import derive from '@/lib/derive';
import * as haptics from '@/lib/haptics';
import { useStore } from '@/lib/useStore';
import { color, font, layout, shadow, touch } from '@/lib/theme';

function MoundButton() {
  // Context dot: warn-amber on the ring's upper-right when today has unlogged
  // program-day rows.
  const due = useStore(() => derive.dueTodayRows().some((r: any) => !r.logged));
  return (
    <View style={styles.moundSlot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log a session"
        onPressIn={() => haptics.impactLight()}
        onPress={() => router.push('/session-log')}
        style={({ pressed }) => [styles.moundRing, pressed && { transform: [{ scale: 0.94 }] }]}>
        <View style={styles.moundGap}>
          <View style={[styles.mound, shadow.mound]}>
            <PencilLine size={28} color="#FFFFFF" strokeWidth={1.75} />
          </View>
        </View>
        {due ? <View style={styles.moundDot} /> : null}
      </Pressable>
    </View>
  );
}

function BellButton() {
  // Badge = alerts.build() count, danger dot rollup — derived, never stored.
  const { count, hasRed } = useStore(() => {
    const alerts = derive.buildAlerts();
    return { count: alerts.length, hasRed: alerts.some((a: any) => a.severity === 'red') };
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Alerts, ${count} active`}
      onPress={() => router.push('/alerts')}
      hitSlop={8}
      style={{ paddingHorizontal: 8 }}>
      <Bell size={22} color={color.ink.secondary} strokeWidth={1.75} />
      {count > 0 ? (
        <View style={[styles.badge, { backgroundColor: hasRed ? color.danger.fill : color.warn.fill }]}>
          <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function GearButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={() => router.push('/settings')}
      hitSlop={8}
      style={{ paddingLeft: 8, paddingRight: 16 }}>
      <Settings size={22} color={color.ink.secondary} strokeWidth={1.75} />
    </Pressable>
  );
}

function HeaderRight() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <BellButton />
      <GearButton />
    </View>
  );
}

export default function TabLayout() {
  // Bottom safe-area inset (home indicator on notched iPhones) — the tab
  // bar height was a bare constant with no insets.bottom term, risking the
  // raised Mound FAB and tab labels crowding the home indicator on-device.
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenListeners={{
        tabPress: () => haptics.selection(),
      }}
      screenOptions={{
        headerStyle: { backgroundColor: color.bg.base },
        headerTitleStyle: { fontFamily: font.sansSemiBold, color: color.ink.hi, fontSize: 17 },
        headerShadowVisible: false,
        headerRight: () => <HeaderRight />,
        // Clamp+center scene content on large screens (iPad) — see
        // lib/theme.ts `layout.maxContentWidth` for why. Header/tab bar
        // above stay full width; only the body column is constrained.
        sceneStyle: { backgroundColor: color.bg.base, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
        tabBarActiveTintColor: color.accent.text,
        tabBarInactiveTintColor: color.ink.muted,
        tabBarLabelStyle: { fontFamily: font.sansMedium, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: color.surface.card,
          borderTopWidth: 1,
          borderTopColor: color.border.default,
          height: touch.tabBar + 28 + insets.bottom,
          paddingBottom: insets.bottom,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <House size={24} strokeWidth={1.75} color={focused ? color.accent.brand : color.ink.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="roster"
        options={{
          title: 'Roster',
          tabBarIcon: ({ focused }) => (
            <Users size={24} strokeWidth={1.75} color={focused ? color.accent.brand : color.ink.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="mound"
        options={{
          title: '',
          tabBarButton: () => <MoundButton />,
        }}
      />
      <Tabs.Screen
        name="train"
        options={{
          title: 'Train',
          tabBarIcon: ({ focused }) => (
            <ClipboardList size={24} strokeWidth={1.75} color={focused ? color.accent.brand : color.ink.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="season"
        options={{
          title: 'Season',
          tabBarIcon: ({ focused }) => (
            <Trophy size={24} strokeWidth={1.75} color={focused ? color.accent.brand : color.ink.muted} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  moundSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: -14, // the mound rises 14px proud of the tab bar
  },
  // 3px brand-cyan ring …
  moundRing: {
    width: touch.mound + 12,
    height: touch.mound + 12,
    borderRadius: (touch.mound + 12) / 2,
    borderWidth: 3,
    borderColor: color.accent.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // … with a 3px white gap …
  moundGap: {
    width: touch.mound + 6,
    height: touch.mound + 6,
    borderRadius: (touch.mound + 6) / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // … around the 60px accent.text mound.
  mound: {
    width: touch.mound,
    height: touch.mound,
    borderRadius: touch.mound / 2,
    backgroundColor: color.accent.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moundDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: color.warn.fill,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontFamily: font.sansSemiBold,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
});
