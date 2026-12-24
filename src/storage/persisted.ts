import { createStore, type Store } from '../core/store.ts';
import type { Storage } from './types.ts';

export interface PersistedStore<T> extends Store<T> {
  /** Resolves when the latest value has reached storage. */
  flush(): Promise<void>;
}

/**
 * A store that remembers its value under one key. `revive` receives whatever an older
 * version of Macanux left behind and must return a valid value.
 */
export async function persistedStore<T>(
  storage: Storage,
  key: string,
  revive: (saved: unknown) => T,
): Promise<PersistedStore<T>> {
  const saved = await storage.get<unknown>('kv', key).catch(() => undefined);
  const store = createStore(revive(saved));
  let pending: Promise<void> | undefined;

  const save = (): Promise<void> => {
    // Several changes in the same tick become one write.
    pending ??= Promise.resolve().then(async () => {
      pending = undefined;
      try {
        await storage.write('kv', { put: [[key, store.get()]] });
      } catch (error) {
        console.warn(`[macanux] could not save "${key}"`, error);
      }
    });
    return pending;
  };

  store.subscribe(() => void save());
  return { ...store, flush: () => pending ?? Promise.resolve() };
}
