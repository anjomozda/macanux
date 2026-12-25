import { persistedStore, type PersistedStore } from '../storage/persisted.ts';
import type { Storage } from '../storage/types.ts';
import type { Emitter } from './emitter.ts';
import type { SystemEvents } from './events.ts';
import type { Host, Permission } from './host.ts';

export interface Notice {
  time: number;
  title: string;
  text: string;
}

interface Saved {
  /** Oldest first. */
  recent: readonly Notice[];
  /** Whether the person has already been told that the browser could call them. */
  offered: boolean;
}

export const PLAIN = 'Message';
const REMEMBERED = 20;
const LONGEST = 200;

const isNotice = (value: unknown): value is Notice => {
  const { time, title, text } = (value ?? {}) as Partial<Notice>;
  return typeof time === 'number' && typeof title === 'string' && typeof text === 'string';
};

function revive(saved: unknown): Saved {
  const { recent, offered } = (saved ?? {}) as Partial<Saved>;
  return {
    recent: Array.isArray(recent) ? recent.filter(isNotice).slice(-REMEMBERED) : [],
    offered: offered === true,
  };
}

function shorten(text: string): string {
  const line = text.trim().replace(/\s+/g, ' ');
  if (line.length <= LONGEST) return line;
  return `${line.slice(0, LONGEST - 3).replace(/\s+\S*$/, '')}...`;
}

/** Messages for the person: in the corner, and from the browser when they are somewhere else. */
export class Notices {
  readonly #store: PersistedStore<Saved>;
  readonly #events: Emitter<SystemEvents>;
  readonly #host: Host;
  readonly #now: () => number;

  private constructor(
    store: PersistedStore<Saved>,
    { events, host, now }: { events: Emitter<SystemEvents>; host: Host; now: () => number },
  ) {
    this.#store = store;
    this.#events = events;
    this.#host = host;
    this.#now = now;
  }

  static async load(system: {
    storage: Storage;
    events: Emitter<SystemEvents>;
    host: Host;
    now: () => number;
  }): Promise<Notices> {
    return new Notices(await persistedStore(system.storage, 'notices', revive), system);
  }

  /** The last twenty, oldest first. */
  get recent(): readonly Notice[] {
    return this.#store.get().recent;
  }

  send(words: string, title = PLAIN): void {
    const notice = { time: this.#now(), title, text: shorten(words) };
    this.#store.set((saved) => ({
      ...saved,
      recent: [...saved.recent, notice].slice(-REMEMBERED),
    }));
    this.#events.emit('notice', { title, text: notice.text });

    if (!this.#host.away()) return;
    const { notifications } = this.#host;
    const permission = notifications.permission();
    if (permission === 'granted') {
      notifications.show(title === PLAIN ? 'Macanux' : title, notice.text);
    } else if (permission === 'default' && !this.#store.get().offered) {
      this.#store.set((saved) => ({ ...saved, offered: true }));
      this.#events.emit('missed', {});
    }
  }

  /**
   * Asks the browser for permission, unless it has already been given or refused. Browsers only
   * listen to this right after a key or a click.
   */
  async allow(): Promise<Permission> {
    const { notifications } = this.#host;
    const permission = notifications.permission();
    return permission === 'default' ? notifications.ask() : permission;
  }

  flush(): Promise<void> {
    return this.#store.flush();
  }
}
