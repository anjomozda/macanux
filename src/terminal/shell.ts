import { parseArgs } from '../commands/args.ts';
import { helpText } from '../commands/manual.ts';
import type { Command, CommandContext } from '../commands/types.ts';
import type { System } from '../core/system.ts';
import { closest } from '../core/text.ts';
import { FsError } from '../filesystem/errors.ts';
import { HOME, resolvePath } from '../filesystem/path.ts';
import type { FileSystem } from '../filesystem/vfs.ts';
import { ansi, plain, type Style } from './ansi.ts';
import { Interrupted, PipeClosed, ShellExit, ShellSyntaxError, UsageError } from './errors.ts';
import { expandToString, expandWords, type ExpansionContext } from './expand.ts';
import { parse, type Pipeline, type Redirect, type SimpleCommand } from './parser.ts';
import { Capture, FileOutput, Gate, Pipe, TextInput, type Input, type Output } from './streams.ts';
import type { Tty } from './tty.ts';

export const STATUS = {
  ok: 0,
  failure: 1,
  usage: 2,
  notExecutable: 126,
  notFound: 127,
  interrupted: 130,
  brokenPipe: 141,
} as const;

export interface ShellIo {
  stdin: Input;
  stdout: Output;
  stderr: Output;
  signal: AbortSignal;
  tty?: Tty;
}

export interface ShellState {
  cwd: string;
  vars: Map<string, string>;
  exported: Set<string>;
  aliases: Map<string, string>;
  /** `$0`, `$1`, … */
  parameters: string[];
}

const MAX_DEPTH = 40;

/** Interprets command lines. It knows nothing about screens, keys or React. */
export class Shell {
  readonly system: System;
  readonly fs: FileSystem;
  readonly vars: Map<string, string>;
  readonly exported: Set<string>;
  readonly aliases: Map<string, string>;
  readonly parameters: string[];
  cwd: string;
  status = 0;
  /** Set for people. Scripts and `.bashrc` run without telling the rest of the system. */
  interactive: boolean;
  #depth: number;

  constructor(
    system: System,
    options: { fs?: FileSystem; state?: ShellState; interactive?: boolean; depth?: number } = {},
  ) {
    const state = options.state ?? initialState();
    this.system = system;
    this.fs = options.fs ?? system.fs;
    this.cwd = state.cwd;
    this.vars = new Map(state.vars);
    this.exported = new Set(state.exported);
    this.aliases = new Map(state.aliases);
    this.parameters = [...state.parameters];
    this.interactive = options.interactive ?? false;
    this.#depth = options.depth ?? 0;
  }

  /** A copy whose changes stay its own: pipelines, `$(...)` and scripts. */
  fork(options: { parameters?: string[]; fs?: FileSystem } = {}): Shell {
    if (this.#depth >= MAX_DEPTH) throw new ShellSyntaxError('too many nested shells');
    const copy = new Shell(this.system, {
      fs: options.fs ?? this.fs,
      state: {
        cwd: this.cwd,
        vars: this.vars,
        exported: this.exported,
        aliases: this.aliases,
        parameters: options.parameters ?? this.parameters,
      },
      interactive: this.interactive,
      depth: this.#depth + 1,
    });
    copy.status = this.status;
    return copy;
  }

  path(input: string): string {
    return resolvePath(this.cwd, input, this.home);
  }

  get home(): string {
    return this.vars.get('HOME') ?? HOME;
  }

  variable(name: string): string | undefined {
    switch (name) {
      case '?':
        return String(this.status);
      case '$':
        return String(this.system.bootId);
      case '#':
        return String(Math.max(0, this.parameters.length - 1));
      case '@':
        return this.parameters.slice(1).join(' ');
      case '!':
        return '';
      default:
        return /^\d$/.test(name) ? this.parameters[Number(name)] : this.vars.get(name);
    }
  }

  setVariable(name: string, value: string, exported = false): void {
    this.vars.set(name, value);
    if (exported) this.exported.add(name);
  }

  changeDirectory(path: string): void {
    // Listing proves that it exists, is a directory and may be entered.
    this.fs.readdir(path);
    this.setVariable('OLDPWD', this.cwd, true);
    this.cwd = path;
    this.setVariable('PWD', path, true);
  }

  /** Runs a command line and returns the status of its last command. */
  async run(line: string, io: ShellIo): Promise<number> {
    let pipelines: Pipeline[];
    try {
      pipelines = parse(line, this.aliases);
    } catch (error) {
      if (!(error instanceof ShellSyntaxError)) throw error;
      io.stderr.write(`msh: ${error.message}\n`);
      return (this.status = STATUS.usage);
    }
    for (const pipeline of pipelines) {
      if (pipeline.connector === '&&' && this.status !== 0) continue;
      if (pipeline.connector === '||' && this.status === 0) continue;
      this.status = await this.#runPipeline(pipeline, io);
      if (io.signal.aborted) return (this.status = STATUS.interrupted);
    }
    return this.status;
  }

  /** Runs a file line by line in this very shell, the way `source` does. */
  async source(text: string, io: ShellIo): Promise<number> {
    for (const line of text.split('\n')) {
      if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
      await this.run(line, io);
      if (io.signal.aborted) break;
    }
    return this.status;
  }

  /** Runs words that need no further expansion. Used by commands that start other commands. */
  async exec(words: readonly string[], io: ShellIo): Promise<number> {
    const [name, ...argv] = words;
    if (name === undefined) return STATUS.ok;
    try {
      return (this.status = await this.#execute(name, argv, io));
    } catch (error) {
      return (this.status = this.#report(error, 'msh', io.stderr));
    }
  }

  // --- pipelines -------------------------------------------------------------------------

  async #runPipeline(pipeline: Pipeline, io: ShellIo): Promise<number> {
    const { commands } = pipeline;
    if (commands.length === 1) return this.#runSimple(commands[0]!, io);

    const pipes = commands.slice(1).map(() => new Pipe());
    const statuses = await Promise.all(
      commands.map(async (command, index) => {
        const input = pipes[index - 1];
        const output = pipes[index];
        try {
          return await this.fork().#runSimple(command, {
            ...io,
            stdin: input ?? io.stdin,
            stdout: output ?? io.stdout,
          });
        } finally {
          output?.end();
          input?.cancel();
        }
      }),
    );
    return statuses.at(-1) ?? STATUS.ok;
  }

  async #runSimple(command: SimpleCommand, io: ShellIo): Promise<number> {
    const files: FileOutput[] = [];
    // The status of `x=$(false)` is the status of what ran inside.
    let substituted: number = STATUS.ok;
    try {
      const expansion = this.#expansion(io, (status) => (substituted = status));
      const words = await expandWords(command.words, {
        ...expansion,
        literal: this.#isLiteral(command),
      });
      const assignments: [string, string][] = [];
      for (const { name, value } of command.assignments) {
        assignments.push([name, await expandToString(value, expansion)]);
      }
      const redirected = await this.#redirect(command.redirects, io, expansion, files);

      if (words.length === 0) {
        for (const [name, value] of assignments) this.setVariable(name, value);
        return substituted;
      }
      return await this.#withVariables(assignments, () =>
        this.#execute(words[0]!, words.slice(1), redirected),
      );
    } catch (error) {
      return this.#report(error, 'msh', io.stderr);
    } finally {
      for (const file of files) file.close();
    }
  }

  /** Whether this command wants its words without any files in the place of stars. */
  #isLiteral({ words }: SimpleCommand): boolean {
    const [part, ...rest] = words[0]?.parts ?? [];
    if (part?.kind !== 'text' || rest.length > 0) return false;
    return this.system.commands.get(part.value)?.literal ?? false;
  }

  /** `NAME=value command` sets the variable for that one command only. */
  async #withVariables<T>(entries: [string, string][], work: () => Promise<T>): Promise<T> {
    const previous = entries.map(([name]) => [name, this.vars.get(name)] as const);
    for (const [name, value] of entries) this.vars.set(name, value);
    try {
      return await work();
    } finally {
      for (const [name, value] of previous) {
        if (value === undefined) this.vars.delete(name);
        else this.vars.set(name, value);
      }
    }
  }

  async #redirect(
    redirects: Redirect[],
    io: ShellIo,
    expansion: ExpansionContext,
    files: FileOutput[],
  ): Promise<ShellIo> {
    const next = { ...io };
    for (const redirect of redirects) {
      if (redirect.merge) {
        next.stderr = next.stdout;
        continue;
      }
      const target = this.path(await expandToString(redirect.file!, expansion));
      if (redirect.stream === 'stdin') {
        next.stdin = new TextInput(this.fs.readText(target));
        continue;
      }
      const file = new FileOutput(this.fs, target, redirect.append);
      files.push(file);
      if (redirect.stream !== 'stderr') next.stdout = file;
      if (redirect.stream !== 'stdout') next.stderr = file;
    }
    return next;
  }

  #expansion(io: ShellIo, onSubstitution: (status: number) => void): ExpansionContext {
    return {
      fs: this.fs,
      cwd: this.cwd,
      home: this.home,
      variable: (name) => this.variable(name),
      substitute: async (source) => {
        const output = new Capture();
        const status = await this.fork().run(source, {
          stdin: new TextInput(''),
          stdout: output,
          stderr: io.stderr,
          signal: io.signal,
        });
        onSubstitution(status);
        return output.text;
      },
    };
  }

  // --- single commands -------------------------------------------------------------------

  async #execute(name: string, argv: string[], io: ShellIo): Promise<number> {
    const command = this.#lookup(name);
    if (typeof command === 'string') return this.#runScript(command, name, argv, io);
    if (!command) return this.#unknown(name, io);

    const status = await this.#invoke(command, name, argv, io);
    if (this.interactive) {
      const { cwd, home } = this;
      this.system.events.emit('exec', { name: command.name, args: argv, status, cwd, home });
    }
    return status;
  }

  /** A command, the path of a script, or undefined. */
  #lookup(name: string): Command | string | undefined {
    if (!name.includes('/')) return this.system.commands.get(name);
    const path = this.path(name);
    if (path.startsWith('/bin/')) {
      const command = this.system.commands.get(path.slice('/bin/'.length));
      if (command) return command;
    }
    return path;
  }

  async #invoke(command: Command, name: string, argv: string[], io: ShellIo): Promise<number> {
    const stdout = new Gate(io.stdout);
    const stderr = new Gate(io.stderr);
    let status: number = STATUS.ok;
    const style = (output: Output): Style => (output.isTTY ? ansi : plain);
    const complain = (message: string) => {
      stderr.write(`${name}: ${message}\n`);
      status = STATUS.failure;
    };

    try {
      const { args, flags, asks } = parseArgs(command, argv);
      const columns = stdout.isTTY && io.tty ? io.tty.columns : 80;
      if (asks === 'help') {
        stdout.write(helpText(command, style(stdout), columns));
        return STATUS.ok;
      }
      if (asks === 'version') {
        stdout.write(`${command.name} (Macanux ${this.system.version}), since ${command.since}\n`);
        return STATUS.ok;
      }
      const context: CommandContext = {
        name,
        args,
        flags,
        stdin: io.stdin,
        stdout,
        stderr,
        print: (text = '') => stdout.write(`${text}\n`),
        complain,
        style: style(stdout),
        columns,
        tty: stdout.isTTY ? io.tty : undefined,
        fs: this.fs,
        cwd: this.cwd,
        path: (input) => this.path(input),
        shell: this,
        system: this.system,
        signal: io.signal,
        sleep: (ms) => sleep(ms, io.signal),
      };
      const result = await untilAborted(Promise.resolve(command.run(context)), io.signal);
      return result ?? status;
    } catch (error) {
      return this.#report(error, name, io.stderr);
    } finally {
      // Whatever an interrupted command still tries to print goes nowhere.
      stdout.close();
      stderr.close();
    }
  }

  async #runScript(path: string, name: string, argv: string[], io: ShellIo): Promise<number> {
    if (!this.fs.exists(path)) throw new FsError('ENOENT', name);
    const stat = this.fs.stat(path);
    if (stat.kind === 'dir' || (stat.mode & 0o100) === 0) {
      io.stderr.write(
        `msh: ${name}: ${stat.kind === 'dir' ? 'Is a directory' : 'Permission denied'}\n`,
      );
      return STATUS.notExecutable;
    }
    const script = this.fork({ parameters: [name, ...argv] });
    try {
      return await script.source(this.fs.readText(path), io);
    } catch (error) {
      if (error instanceof ShellExit) return error.status;
      throw error;
    }
  }

  #unknown(name: string, io: ShellIo): number {
    const suggestion = closest(name, this.system.commands.names());
    const style = io.stderr.isTTY ? ansi : plain;
    const hint = suggestion
      ? ` Did you mean ${style.command(suggestion, style.bright(`'${suggestion}'`))}?`
      : '';
    io.stderr.write(`msh: ${name}: command not found.${hint}\n`);
    if (this.interactive) {
      this.system.events.emit('unknown', suggestion ? { name, suggestion } : { name });
    }
    return STATUS.notFound;
  }

  #report(error: unknown, name: string, stderr: Output): number {
    if (error instanceof ShellExit) throw error;
    if (error instanceof Interrupted) return STATUS.interrupted;
    if (error instanceof PipeClosed) return STATUS.brokenPipe;
    if (error instanceof UsageError) {
      stderr.write(`${name}: ${error.message}\n`);
      if (name !== 'msh') stderr.write(`Try '${name} --help'.\n`);
      return STATUS.usage;
    }
    if (error instanceof FsError || error instanceof ShellSyntaxError) {
      stderr.write(`${name}: ${error.message}\n`);
      return error instanceof FsError ? STATUS.failure : STATUS.usage;
    }
    console.error(`[macanux] ${name} crashed`, error);
    stderr.write(`${name}: crashed: ${error instanceof Error ? error.message : String(error)}\n`);
    return STATUS.failure;
  }
}

function initialState(): ShellState {
  const vars = new Map([
    ['USER', 'anjo'],
    ['HOME', HOME],
    ['HOSTNAME', 'macanux'],
    ['SHELL', '/bin/msh'],
    ['PATH', '/bin'],
    ['TERM', 'macanux-crt'],
    ['LANG', 'en_US.UTF-8'],
    ['EDITOR', 'nano'],
    ['PWD', HOME],
  ]);
  return {
    cwd: HOME,
    exported: new Set(vars.keys()),
    vars: vars.set('PS1', '\\u@\\h:\\w\\$ '),
    aliases: new Map(),
    parameters: ['msh'],
  };
}

export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Interrupted());
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    const stop = () => {
      clearTimeout(timer);
      reject(new Interrupted());
    };
    signal.addEventListener('abort', stop, { once: true });
  });
}

/** Stops waiting for a command as soon as the user presses Ctrl+C, even if it ignores that. */
function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Interrupted());
    if (signal.aborted) stop();
    signal.addEventListener('abort', stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}
