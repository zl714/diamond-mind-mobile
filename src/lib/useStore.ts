/* useStore.ts — the reactive bridge between the ported synchronous CT.store
   and React. Replaces the web app's "re-run route() after every mutation"
   pattern: any CT.store mutation notifies subscribers, screens re-render and
   re-select. Selectors run fresh each render (the store is cheap, in-memory,
   synchronous — do NOT async-ify). */
import { useCallback, useState, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import CT from '@/core';

let version = 0;

function subscribe(onStoreChange: () => void): () => void {
  const unsub = CT.store.subscribe(() => {
    version++;
    onStoreChange();
  });
  return unsub;
}

function getSnapshot(): number {
  return version;
}

/** Re-renders on every store mutation; returns whatever the selector reads.

    Also re-renders on screen focus. Reproduced live: deleting a player from
    player/[id] (a stack screen pushed on top of the tab navigator) then
    router.back()-ing to the Roster tab left the list showing the deleted
    player and stale counts — `window.CT.store.getPlayers()` and localStorage
    both already reflected the correct (post-delete) data, so this isn't a
    data bug, it's a dropped re-render: the backgrounded Roster screen's
    pending update from the mutation's emit() never got committed before the
    screen was re-focused (react-native-screens freezes unfocused screens).
    A focus-triggered re-render closes that gap for every useStore() consumer
    without each screen having to special-case it. */
export function useStore<T>(selector: (ct: any) => T): T {
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [, forceOnFocus] = useState(0);
  useFocusEffect(
    useCallback(() => {
      forceOnFocus((n) => n + 1);
    }, []),
  );
  return selector(CT);
}

export { CT };
