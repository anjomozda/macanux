import { persistedStore, type PersistedStore } from '../storage/persisted.ts';
import type { Storage } from '../storage/types.ts';
import type { Emitter } from './emitter.ts';
import type { SystemEvents } from './events.ts';

type Counters = Readonly<Record<string, number>>;

const revive = (saved: unknown): Counters => {
  if (typeof saved !== 'object' || saved === null) return {};
  return Object.fromEntries(Object.entries(saved).filter(([, value]) => Number.isFinite(value)));
};

/** Counters that survive reloads. Achievements and `sysinfo` are built on them. */
export class Stats {
  readonly #store: PersistedStore<Counters>;
  readonly #events: Emitter<SystemEvents>;

  private constructor(store: PersistedStore<Counters>, events: Emitter<SystemEvents>) {
    this.#store = store;
    this.#events = events;
  }

  static async load(storage: Storage, events: Emitter<SystemEvents>): Promise<Stats> {
    return new Stats(await persistedStore(storage, 'stats', revive), events);
  }

  get(name: string): number {
    return this.#store.get()[name] ?? 0;
  }

  all(): Counters {
    return this.#store.get();
  }

  bump(name: string, by = 1): number {
    return this.#write(name, this.get(name) + by);
  }

  /** Keeps the higher of the stored value and `value`. */
  raise(name: string, value: number): number {
    return value > this.get(name) ? this.#write(name, value) : this.get(name);
  }

  flush(): Promise<void> {
    return this.#store.flush();
  }

  #write(name: string, value: number): number {
    this.#store.set((counters) => ({ ...counters, [name]: value }));
    this.#events.emit('stat', { name, value });
    return value;
  }
}
