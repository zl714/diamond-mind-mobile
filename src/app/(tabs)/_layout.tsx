/* Tab shell — B's IA with A's Mound center slot:
   [Home] [Roster] [⬤ THE MOUND] [Train] [Season]
   Active: icon brand cyan (non-text chrome) + label accent.text. Labels always
   visible (sunlight legibility). Selection haptic on tab change. */
import { Tabs, router } from 'expo-router';
import { ClipboardList, House, PencilLine, Settings, Trophy, Users } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import * as haptics from '@/lib/haptics';
import { color, font, shadow, touch } from '@/lib/theme';

function MoundButton() {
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
      </Pressable>
    </View>
  );
}

function GearButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={() => router.push('/settings')}
      hitSlop={8}
      style={{ paddingHorizontal: 16 }}>
      <Settings size={22} color={color.ink.secondary} strokeWidth={1.75} />
    </Pressable>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenListeners={{
        tabPress: () => haptics.selection(),
      }}
      screenOptions={{
        headerStyle: { backgroundColor: color.bg.base },
        headerTitleStyle: { fontFamily: font.sansSemiBold, color: color.ink.hi, fontSize: 17 },
        headerShadowVisible: false,
        headerRight: () => <GearButton />,
        sceneStyle: { backgroundColor: color.bg.base },
        tabBarActiveTintColor: color.accent.text,
        tabBarInactiveTintColor: color.ink.muted,
        tabBarLabelStyle: { fontFamily: font.sansMedium, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: color.surface.card,
          borderTopWidth: 1,
          borderTopColor: color.border.default,
          height: touch.tabBar + 28,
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
});
