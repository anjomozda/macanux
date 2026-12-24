import { persistedStore, type PersistedStore } from '../storage/persisted.ts';
import type { Storage } from '../storage/types.ts';
import { ShellSyntaxError } from './errors.ts';

const LIMIT = 1000;

const revive = (saved: unknown): readonly string[] =>
  Array.isArray(saved) ? saved.filter((line): line is string => typeof line === 'string') : [];

/** The lines typed so far, shared by all tabs and kept between visits. */
export class History {
  readonly #store: PersistedStore<readonly string[]>;

  private constructor(store: PersistedStore<readonly string[]>) {
    this.#store = store;
  }

  static async load(storage: Storage): Promise<History> {
    return new History(await persistedStore(storage, 'history', revive));
  }

  get lines(): readonly string[] {
    return this.#store.get();
  }

  /** A line that starts with a space is not remembered, and neither is a repetition. */
  add(line: string): void {
    if (line.trim() === '' || line.startsWith(' ') || line === this.lines.at(-1)) return;
    this.#store.set((lines) => [...lines, line].slice(-LIMIT));
  }

  clear(): void {
    this.#store.set([]);
  }

  flush(): Promise<void> {
    return this.#store.flush();
  }

  /** The most recent line that starts with `prefix`, for the grey suggestion. */
  suggest(prefix: string): string | undefined {
    if (prefix.trim() === '') return undefined;
    return this.lines.findLast((line) => line.startsWith(prefix) && line !== prefix);
  }

  /** Lines that contain `text`, newest first and without repetitions. */
  search(text: string): string[] {
    return [...new Set(this.lines.filter((line) => line.includes(text)).reverse())];
  }

  /** Replaces `!!`, `!42`, `!-2` and `!text` outside of single quotes. */
  expand(line: string): string {
    if (!line.includes('!')) return line;
    let out = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i]!;
      if (char === "'") quoted = !quoted;
      if (char === '\\') {
        out += char + (line[++i] ?? '');
        continue;
      }
      if (char !== '!' || quoted) {
        out += char;
        continue;
      }
      const event = /^!(!|-?\d+|[A-Za-z][\w-]*)/.exec(line.slice(i));
      const before = line[i - 1];
      if (!event || (before !== undefined && !/[\s;|&(]/.test(before))) {
        out += char;
        continue;
      }
      out += this.#lookup(event[1]!);
      i += event[0].length - 1;
    }
    return out;
  }

  #lookup(event: string): string {
    const { lines } = this;
    const number = Number(event);
    const found =
      event === '!'
        ? lines.at(-1)
        : Number.isInteger(number)
          ? lines.at(number > 0 ? number - 1 : number)
          : lines.findLast((line) => line.startsWith(event));
    if (found === undefined) throw new ShellSyntaxError(`!${event}: no such line in the history`);
    return found;
  }
}
