import { createContext, use, useCallback, useSyncExternalStore } from 'react';
import type { ReadableStore } from '../core/store.ts';
import type { System } from '../core/system.ts';
import type { Sessions } from '../terminal/sessions.ts';
import { themeById, type Theme } from '../themes/index.ts';

export interface MachineContext {
  system: System;
  sessions: Sessions;
}

export const Machine = createContext<MachineContext | undefined>(undefined);

export function useMachine(): MachineContext {
  const machine = use(Machine);
  if (!machine) throw new Error('useMachine() needs a <Machine> above it');
  return machine;
}

export const useStore = <T>(store: ReadableStore<T>): T =>
  useSyncExternalStore(store.subscribe, store.get);

const noStore: ReadableStore<undefined> = { get: () => undefined, subscribe: () => () => {} };

/** For a store that may not exist yet. */
export const useMaybeStore = <T>(store: ReadableStore<T> | undefined): T | undefined =>
  useStore<T | undefined>(store ?? noStore);

export function useTheme(): Theme {
  const { system } = useMachine();
  return themeById(useStore(system.settings).theme);
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const list = matchMedia(query);
      list.addEventListener('change', listener);
      return () => list.removeEventListener('change', listener);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

export const useTouch = (): boolean => useMediaQuery('(pointer: coarse)');

export function useReducedMotion(): boolean {
  const { system } = useMachine();
  const { motion } = useStore(system.settings);
  const device = useMediaQuery('(prefers-reduced-motion: reduce)');
  return motion === 'auto' ? device : motion === 'reduced';
}
