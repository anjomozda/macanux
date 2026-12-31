import { persistedStore, type PersistedStore } from '../storage/persisted.ts';
import type { Storage } from '../storage/types.ts';
import { formatDate } from './dates.ts';
import { formatDuration } from './duration.ts';
import type { Notices } from './notices.ts';

export interface Timer {
  id: number;
  /** The moment, and not what is left. So it does not matter whether anybody was counting. */
  end: number;
  /** How long it was at the start. */
  seconds: number;
  label: string;
}

/** The computer may have slept in between, and then the browser calls back too late. */
const LOOK_EVERY = 20_000;
/** Browsers let hidden pages wait for up to a minute. That is not worth mentioning. */
const LATE = 90_000;

const isTimer = (value: unknown): value is Timer => {
  const { id, end, seconds, label } = (value ?? {}) as Partial<Timer>;
  return (
    Number.isInteger(id) &&
    Number.isFinite(end) &&
    Number.isFinite(seconds) &&
    typeof label === 'string'
  );
};

const revive = (saved: unknown): readonly Timer[] =>
  Array.isArray(saved) ? saved.filter(isTimer) : [];

/** The day is only worth a word when it is another one. */
export function formatMoment(time: number, now: number, today = '%R'): string {
  const same = formatDate(time, '%F') === formatDate(now, '%F');
  return formatDate(time, same ? today : '%d %b %R');
}

/** Counts down in the background, also while the page is closed. */
export class Timers {
  readonly #store: PersistedStore<readonly Timer[]>;
  readonly #notices: Notices;
  readonly #now: () => number;
  #on = false;
  #wait: ReturnType<typeof setTimeout> | undefined;

  private constructor(
    store: PersistedStore<readonly Timer[]>,
    { notices, now }: { notices: Notices; now: () => number },
  ) {
    this.#store = store;
    this.#notices = notices;
    this.#now = now;
  }

  static async load(system: {
    storage: Storage;
    notices: Notices;
    now: () => number;
  }): Promise<Timers> {
    return new Timers(await persistedStore(system.storage, 'timers', revive), system);
  }

  /** The next one that ends is the first. */
  get running(): readonly Timer[] {
    return [...this.#store.get()].sort((a, b) => a.end - b.end);
  }

  start(seconds: number, label = ''): Timer {
    const id = Math.max(0, ...this.running.map((timer) => timer.id)) + 1;
    const timer = { id, end: this.#now() + seconds * 1000, seconds, label };
    this.#store.set((all) => [...all, timer]);
    this.#look();
    return timer;
  }

  /** Returns the one that was stopped, if there was one. */
  cancel(id: number): Timer | undefined {
    const timer = this.running.find((known) => known.id === id);
    if (timer) this.#store.set((all) => all.filter((other) => other !== timer));
    return timer;
  }

  /** Somebody can read now. Also reports what ended while the machine was off. */
  powerOn(): void {
    this.#on = true;
    this.#look();
  }

  powerOff(): void {
    this.#on = false;
    clearTimeout(this.#wait);
  }

  flush(): Promise<void> {
    return this.#store.flush();
  }

  #look(): void {
    clearTimeout(this.#wait);
    if (!this.#on) return;
    const now = this.#now();
    const ended = this.running.filter(({ end }) => end <= now);
    if (ended.length > 0) this.#store.set((all) => all.filter((timer) => !ended.includes(timer)));
    for (const { end, seconds, label } of ended) {
      const words = label || `${formatDuration(seconds)} are over`;
      const since = now - end > LATE ? `, since ${formatMoment(end, now)}` : '';
      this.#notices.send(words + since, 'Timer');
    }
    const [next] = this.running;
    if (!next) return;
    this.#wait = setTimeout(() => this.#look(), Math.min(next.end - now, LOOK_EVERY));
  }
}
