/* Root layout — boots the ported core BEFORE first render (module scope,
   synchronous by design): load → migrate check → seeds.ensure →
   autoCompleteEndedAssignments. Offline-always: zero network calls.
   EXPO_PUBLIC_DEMO=1 seeds a demo state into the byte-identical storage key
   for screenshots/dev — never touches an existing store. */
import CT from '@/core';

if (process.env.EXPO_PUBLIC_DEMO === '1' && !globalThis.localStorage.getItem('diamondMind.v3')) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const demo = require('../dev/demo-state.json');
  globalThis.localStorage.setItem('diamondMind.v3', JSON.stringify(demo));
}
CT.boot.boot(); // synchronous — storage keys byte-identical to the web app

import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import { GeistMono_400Regular, GeistMono_500Medium } from '@expo-google-fonts/geist-mono';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { ToastProvider } from '@/components/Toast';
import { color, font, layout, radius } from '@/lib/theme';

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_400Regular,
    GeistMono_500Medium,
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: color.bg.base }} />;
  }

  const sheet = {
    presentation: 'formSheet' as const,
    sheetGrabberVisible: false,
    sheetAllowedDetents: [0.75, 1.0] as any,
    sheetCornerRadius: radius.sheetTop,
    headerShown: false,
  };

  // Full-screen modals (wizards): headerShown so a Cancel/step-dot header can
  // render, but presented modally (not a push) — assess/new, program-builder,
  // and the generator wizard all use this.
  const fullModal = {
    presentation: 'fullScreenModal' as const,
    headerShown: true,
  };

  return (
    <ToastProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: color.bg.base },
          headerTitleStyle: { fontFamily: font.sansSemiBold, color: color.ink.hi },
          headerTintColor: color.accent.text,
          // Clamp+center body content on large screens (iPad) — see
          // lib/theme.ts `layout.maxContentWidth`. The (tabs) group applies
          // its own equivalent clamp via sceneStyle (see (tabs)/_layout.tsx)
          // so every non-tab stack screen (settings, player detail, sheets,
          // wizards, ...) gets the same treatment here.
          contentStyle: {
            backgroundColor: color.bg.base,
            width: '100%',
            maxWidth: layout.maxContentWidth,
            alignSelf: 'center',
          },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="alerts" options={{ title: 'Alerts' }} />
        <Stack.Screen name="player/[id]" options={{ title: 'Player' }} />
        <Stack.Screen name="player-form" options={sheet} />
        <Stack.Screen name="session-log" options={sheet} />
        <Stack.Screen name="game-form" options={sheet} />
        <Stack.Screen name="game/[id]" options={{ title: 'Box score' }} />
        <Stack.Screen name="armsafety/index" options={{ title: 'Arm Safety' }} />
        <Stack.Screen name="armsafety/[pid]" options={{ title: 'Arm Safety' }} />
        <Stack.Screen name="checkin" options={sheet} />
        <Stack.Screen name="assess/new" options={fullModal} />
        <Stack.Screen name="assess/[sessionId]" options={{ title: 'Assessment' }} />
        <Stack.Screen name="program/[id]" options={{ title: 'Program' }} />
        <Stack.Screen name="program-builder" options={fullModal} />
        <Stack.Screen name="generate/[playerId]" options={fullModal} />
      </Stack>
    </ToastProvider>
  );
}
