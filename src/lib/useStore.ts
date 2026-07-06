/* useStore.ts — the reactive bridge between the ported synchronous CT.store
   and React. Replaces the web app's "re-run route() after every mutation"
   pattern: any CT.store mutation notifies subscribers, screens re-render and
   re-select. Selectors run fresh each render (the store is cheap, in-memory,
   synchronous — do NOT async-ify). */
import { useSyncExternalStore } from 'react';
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

/** Re-renders on every store mutation; returns whatever the selector reads. */
export function useStore<T>(selector: (ct: any) => T): T {
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return selector(CT);
}

export { CT };
