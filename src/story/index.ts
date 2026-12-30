import type { Emitter } from '../core/emitter.ts';
import type { SystemEvents } from '../core/events.ts';
import { persistedStore, type PersistedStore } from '../storage/persisted.ts';
import type { Storage } from '../storage/types.ts';
import type { Chapter } from './types.ts';

export type { Chapter } from './types.ts';

const files = import.meta.glob<Chapter>('./chapters/*.ts', { eager: true, import: 'default' });

export const chapters: readonly Chapter[] = Object.values(files).sort((a, b) => a.life - b.life);

export const LIVES = 9;

const revive = (saved: unknown): readonly number[] =>
  Array.isArray(saved) ? saved.filter((life): life is number => Number.isInteger(life)) : [];

/** Which of the nine lives have been found so far. */
export class Lives {
  readonly #store: PersistedStore<readonly number[]>;
  readonly #events: Emitter<SystemEvents>;

  private constructor(store: PersistedStore<readonly number[]>, events: Emitter<SystemEvents>) {
    this.#store = store;
    this.#events = events;
  }

  static async load(storage: Storage, events: Emitter<SystemEvents>): Promise<Lives> {
    return new Lives(await persistedStore(storage, 'lives', revive), events);
  }

  get found(): readonly number[] {
    return this.#store.get();
  }

  /** The chapter that belongs to a name. */
  recall(name: string): Chapter | undefined {
    return chapters.find((chapter) => chapter.keeper === name.trim().toLowerCase());
  }

  /** What he lets slip about the next life, once somebody has found the one before it. */
  get hint(): string | undefined {
    const next = chapters.find(({ life }) => !this.found.includes(life));
    return next && this.found.includes(next.life - 1) ? next.hint : undefined;
  }

  /** Returns true when this life had not been found before. */
  unlock(chapter: Chapter): boolean {
    if (this.found.includes(chapter.life)) return false;
    this.#store.set((found) => [...found, chapter.life].sort((a, b) => a - b));
    this.#events.emit('life', { number: chapter.life });
    return true;
  }

  flush(): Promise<void> {
    return this.#store.flush();
  }
}
