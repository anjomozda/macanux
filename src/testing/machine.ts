import { seededRng, type Rng } from '../core/random.ts';
import { TEST_HOST, type Host } from '../core/host.ts';
import { System } from '../core/system.ts';
import { MemoryStorage, type Storage } from '../storage/index.ts';
import { stripAnsi } from '../terminal/ansi.ts';
import { Shell } from '../terminal/shell.ts';
import { Capture, TextInput, type Input } from '../terminal/streams.ts';
import type { Tty } from '../terminal/tty.ts';

export interface Result {
  out: string;
  err: string;
  status: number;
}

export interface RunOptions {
  /** Text on standard input. */
  input?: string;
  /** Pretends that a person is watching. Output then contains colours. */
  tty?: Partial<Tty>;
  signal?: AbortSignal;
}

export interface Machine {
  system: System;
  shell: Shell;
  /** Moves the clock and nothing else. */
  advance(seconds: number): void;
  run(line: string, options?: RunOptions): Promise<Result>;
  /** What Macan has said so far. */
  said: string[];
}

/** Friday, 9 January 2026, noon. */
const NOON = new Date(2026, 0, 9, 12, 0, 0).getTime();

const SILENT_TTY: Tty = {
  columns: 80,
  rows: 24,
  ask: async () => null,
  live: () => ({ update: () => {}, done: () => {} }),
  clear: () => {},
  open: async () => undefined,
};

/** Input of somebody who presses Ctrl+D right away. */
const NOBODY: Input = { isTTY: true, read: async () => null };

/** A complete Macanux without a screen: real disk, real commands, predictable time and luck. */
export async function createMachine(
  options: { storage?: Storage; host?: Partial<Host>; now?: number; rng?: Rng } = {},
): Promise<Machine> {
  let now = options.now ?? NOON;
  const system = await System.create({
    storage: options.storage ?? new MemoryStorage(),
    now: () => now,
    rng: options.rng ?? seededRng(9),
    host: { ...TEST_HOST, ...options.host },
  });
  system.ready();
  const said: string[] = [];
  system.events.on('say', ({ text }) => said.push(text));
  const shell = new Shell(system, { interactive: true });

  return {
    system,
    shell,
    said,
    advance(seconds) {
      now += seconds * 1000;
    },
    async run(line, { input, tty, signal } = {}) {
      const stdout = new Capture(tty !== undefined);
      const stderr = new Capture(tty !== undefined);
      const status = await shell.run(line, {
        stdin: input === undefined ? (tty ? NOBODY : new TextInput('')) : new TextInput(input),
        stdout,
        stderr,
        signal: signal ?? new AbortController().signal,
        ...(tty ? { tty: { ...SILENT_TTY, ...tty } } : {}),
      });
      return { out: stdout.text, err: stripAnsi(stderr.text), status };
    },
  };
}
