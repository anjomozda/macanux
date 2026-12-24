import type { ReadableStore } from '../core/store.ts';
import { AnsiParser, type Segment } from './ansi.ts';
import type { LiveRegion } from './tty.ts';

export type LineKind = 'output' | 'prompt' | 'macan' | 'notice';

export interface Line {
  id: number;
  kind: LineKind;
  segments: readonly Segment[];
}

export interface ScreenView {
  lines: readonly Line[];
  /** Counts how often the screen was cleared, so that the UI can let the old image fade. */
  cleared: number;
}

const SCROLLBACK = 2000;
const TAB = 8;

/** Runs `work` soon, but not more often than the screen can show it. */
export type Scheduler = (work: () => void) => void;

const nextFrame: Scheduler = (work) => {
  // Background tabs get no frames, but their output must not pile up.
  if (typeof requestAnimationFrame === 'function' && !document.hidden) requestAnimationFrame(work);
  else setTimeout(work, 16);
};

/** The lines of one terminal, independent of how they are drawn. */
export class Screen implements ReadableStore<ScreenView> {
  readonly #listeners = new Set<() => void>();
  readonly #schedule: Scheduler;
  readonly #parser = new AnsiParser();
  #lines: Line[] = [];
  #view: ScreenView = { lines: [], cleared: 0 };
  #nextId = 1;
  /** The last line is still waiting for its end. */
  #open = false;
  #column = 0;
  #pending = false;

  constructor(schedule: Scheduler = nextFrame) {
    this.#schedule = schedule;
  }

  get = (): ScreenView => this.#view;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** True when the next text would start at the beginning of a line. */
  get atLineStart(): boolean {
    return !this.#open;
  }

  write(text: string, kind: LineKind = 'output'): void {
    if (text === '') return;
    for (const segment of this.#parser.parse(text)) {
      const pieces = segment.text.replaceAll('\r\n', '\n').split('\n');
      for (const [index, piece] of pieces.entries()) {
        if (index > 0) this.#endLine(kind);
        if (piece !== '') this.#append({ ...segment, text: piece }, kind);
      }
    }
    this.#changed();
  }

  /** Writes a line of its own, wherever the cursor is. */
  line(text: string, kind: LineKind = 'output'): void {
    if (this.#open) this.#endLine(kind);
    this.write(`${text}\n`, kind);
  }

  clear(): void {
    this.#lines = [];
    this.#open = false;
    this.#column = 0;
    this.#view = { ...this.#view, cleared: this.#view.cleared + 1 };
    this.#changed();
  }

  /** Lines at the bottom that can be rewritten until `done` is called. */
  live(): LiveRegion {
    if (this.#open) this.#endLine('output');
    let ids = new Set<number>();
    return {
      update: (text) => {
        const parser = new AnsiParser();
        const lines = text
          .replace(/\n$/, '')
          .split('\n')
          .map((line): Line => ({
            id: this.#nextId++,
            kind: 'output',
            segments: parser.parse(line),
          }));
        const at = this.#lines.findIndex((line) => ids.has(line.id));
        if (at === -1) this.#lines.push(...lines);
        else this.#lines.splice(at, ids.size, ...lines);
        ids = new Set(lines.map((line) => line.id));
        this.#changed();
      },
      done: () => {
        ids = new Set();
      },
    };
  }

  /** The visible text, for copying and tests. */
  text(): string {
    return this.#lines
      .map((line) => line.segments.map((segment) => segment.text).join(''))
      .join('\n');
  }

  #append(segment: Segment, kind: LineKind): void {
    let text = '';
    for (const char of segment.text) {
      if (char === '\t') {
        const width = TAB - (this.#column % TAB);
        text += ' '.repeat(width);
        this.#column += width;
      } else if (char === '\r') {
        // Back to the start: what was on this line is overwritten.
        text = '';
        this.#column = 0;
        if (this.#open) this.#lines.pop();
        this.#open = false;
      } else if (char >= ' ' || char === '\u001b') {
        text += char;
        this.#column++;
      }
    }
    if (text === '') return;
    const part = { ...segment, text };
    const last = this.#lines.at(-1);
    if (this.#open && last) {
      this.#lines[this.#lines.length - 1] = { ...last, segments: [...last.segments, part] };
    } else {
      this.#lines.push({ id: this.#nextId++, kind, segments: [part] });
      this.#open = true;
    }
  }

  #endLine(kind: LineKind): void {
    if (!this.#open) this.#lines.push({ id: this.#nextId++, kind, segments: [] });
    this.#open = false;
    this.#column = 0;
  }

  #changed(): void {
    if (this.#lines.length > SCROLLBACK) this.#lines.splice(0, this.#lines.length - SCROLLBACK);
    if (this.#pending) return;
    this.#pending = true;
    this.#schedule(() => {
      this.#pending = false;
      this.#view = { ...this.#view, lines: [...this.#lines] };
      for (const listener of [...this.#listeners]) listener();
    });
  }
}
