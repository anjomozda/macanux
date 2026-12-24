import type { System } from '../core/system.ts';
import type { FileSystem } from '../filesystem/vfs.ts';
import type { Style } from '../terminal/ansi.ts';
import type { Shell } from '../terminal/shell.ts';
import type { Input, Output } from '../terminal/streams.ts';
import type { Tty } from '../terminal/tty.ts';

export const CATEGORIES = {
  system: 'The machine itself',
  filesystem: 'Files and directories',
  text: 'Reading and slicing text',
  utilities: 'Everyday tools',
  developer: 'Developer tools',
  macan: 'The cat',
  fun: 'Things without a purpose',
  games: 'Games',
} as const;

export type Category = keyof typeof CATEGORIES;

export type Completion =
  | 'path'
  | 'directory'
  | 'command'
  | 'variable'
  | readonly string[]
  | ((system: System) => readonly string[]);

export interface ArgSpec {
  /** Shown in the usage line, for example `file`. */
  name: string;
  summary?: string;
  optional?: boolean;
  /** Accepts any number of values. Only allowed for the last argument. */
  many?: boolean;
  /** What the Tab key offers at this position. */
  complete?: Completion;
}

export interface FlagSpec {
  short?: string;
  summary: string;
  /** Without a type the flag is a switch. */
  type?: 'number' | 'string';
  /** Placeholder for the value in the documentation. */
  value?: string;
  default?: number | string;
  choices?: readonly string[];
  /** Allows `-5` instead of `-n 5`. */
  digits?: boolean;
}

export type FlagSpecs = Record<string, FlagSpec>;

type ValueOf<S extends FlagSpec> = S extends { type: 'number' }
  ? S extends { default: number }
    ? number
    : number | undefined
  : S extends { type: 'string' }
    ? S extends { default: string }
      ? string
      : string | undefined
    : boolean;

export type FlagValues<F extends FlagSpecs> = string extends keyof F
  ? Record<string, boolean | number | string | undefined>
  : { [K in keyof F]: ValueOf<F[K]> };

export interface Example {
  command: string;
  note: string;
  /** Exit status when it is not 0. */
  status?: number;
  /** Needs a person in front of the screen, so tests do not run it. */
  interactive?: boolean;
}

export interface CommandContext<F extends FlagSpecs = FlagSpecs> {
  /** The name it was called by, which may be an alias. */
  name: string;
  args: string[];
  flags: FlagValues<F>;

  stdin: Input;
  stdout: Output;
  stderr: Output;
  /** Prints one line. */
  print: (text?: string) => void;
  /** Reports a problem, keeps going, and makes the command end with status 1. */
  complain: (message: string) => void;
  /** Colours and links. They disappear by themselves when the output is a file or a pipe. */
  style: Style;
  /** Width to format for. 80 when nobody is watching. */
  columns: number;
  /** The screen and the person in front of it. Missing in pipes, scripts and tests. */
  tty: Tty | undefined;

  fs: FileSystem;
  cwd: string;
  /** Resolves a path the user typed. */
  path: (input: string) => string;

  shell: Shell;
  system: System;
  /** Aborted by Ctrl+C. */
  signal: AbortSignal;
  /** Waits, and stops waiting on Ctrl+C. */
  sleep: (ms: number) => Promise<void>;
}

type Result = void | number;

export interface CommandDefinition<F extends FlagSpecs> {
  name: string;
  /** One line for `help` and the top of the manual page. */
  summary: string;
  /** The version of Macanux that introduced it. */
  since: string;
  /** Longer explanation for the manual page. */
  description?: string;
  aliases?: readonly string[];
  args?: readonly ArgSpec[];
  flags?: F;
  /** Unknown flags are passed on as ordinary arguments, as `echo` does. */
  passthrough?: boolean;
  /** A star stays a star instead of becoming a list of files, so `calc 2 * 3` works. */
  literal?: boolean;
  examples: readonly Example[];
  /** What Macan has to say about it. Printed at the end of the manual page. */
  macan?: string;
  seeAlso?: readonly string[];
  /** Leaves it out of `help` and Tab. It still works, and still has a manual page. */
  hidden?: boolean;
  /** Returns the exit status, or nothing for 0. */
  run(context: CommandContext<F>): Result | Promise<Result>;
}

/** A command as the rest of the system sees it. */
export interface Command extends CommandDefinition<FlagSpecs> {
  category: Category;
}

/** Declares a command. The file it lives in decides its category and registers it. */
export const defineCommand = <const F extends FlagSpecs = Record<never, FlagSpec>>(
  definition: CommandDefinition<F>,
): CommandDefinition<F> => definition;
