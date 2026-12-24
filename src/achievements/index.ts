import type { SystemEvents } from '../core/events.ts';
import type { ReadableStore } from '../core/store.ts';
import type { System } from '../core/system.ts';
import { persistedStore, type PersistedStore } from '../storage/persisted.ts';
import type { Achievement } from './types.ts';

export type { Achievement } from './types.ts';

const files = import.meta.glob<Achievement>(['./list/*.ts', '!./list/*.test.ts'], {
  eager: true,
  import: 'default',
});

type Unlocked = Readonly<Record<string, number>>;

const revive = (saved: unknown): Unlocked =>
  typeof saved === 'object' && saved !== null
    ? Object.fromEntries(Object.entries(saved).filter(([, time]) => typeof time === 'number'))
    : {};

const TIERS = ['common', 'rare', 'legendary'];

/** Watches what happens and hands out achievements. */
export class Achievements {
  readonly all: readonly Achievement[];
  readonly #system: System;
  readonly #unlocked: PersistedStore<Unlocked>;

  constructor(
    system: System,
    unlocked: PersistedStore<Unlocked>,
    all: readonly Achievement[] = Object.values(files),
  ) {
    this.#system = system;
    this.#unlocked = unlocked;
    this.all = [...all].sort(
      (a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || a.title.localeCompare(b.title),
    );
    system.events.onAny((type, payload) => this.#check(type, payload));
  }

  static async load(system: System): Promise<Achievements> {
    return new Achievements(system, await persistedStore(system.storage, 'achievements', revive));
  }

  get unlocked(): ReadableStore<Unlocked> {
    return this.#unlocked;
  }

  has(id: string): boolean {
    return this.#unlocked.get()[id] !== undefined;
  }

  progress(achievement: Achievement): { value: number; target: number } {
    if (this.has(achievement.id)) {
      const target = 'counter' in achievement ? achievement.target : 1;
      return { value: target, target };
    }
    if (!('counter' in achievement)) return { value: 0, target: 1 };
    const { counter, target } = achievement;
    return { value: Math.min(target, this.#system.stats.get(counter)), target };
  }

  flush(): Promise<void> {
    return this.#unlocked.flush();
  }

  #check(type: keyof SystemEvents, payload: unknown): void {
    for (const achievement of this.all) {
      if (this.has(achievement.id)) continue;
      if ('counter' in achievement) {
        const stat = payload as SystemEvents['stat'];
        if (type !== 'stat' || stat.name !== achievement.counter) continue;
        if (stat.value < achievement.target) continue;
      } else {
        if (achievement.on !== type) continue;
        // The types of `on` and `when` belong together, which was checked where it was defined.
        const when = achievement.when as ((event: unknown, system: System) => boolean) | undefined;
        if (when && !when(payload, this.#system)) continue;
      }
      this.#unlocked.set((all) => ({ ...all, [achievement.id]: this.#system.now() }));
      this.#system.events.emit('achievement', { id: achievement.id });
    }
  }
}
