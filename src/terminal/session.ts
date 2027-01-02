import { createStore, type Store } from '../core/store.ts';
import type { System } from '../core/system.ts';
import { tildify } from '../filesystem/path.ts';
import { complete } from './complete.ts';
import { LineEditor } from './editor.ts';
import { ShellExit, ShellSyntaxError } from './errors.ts';
import { tokenize } from './lexer.ts';
import { renderPrompt } from './prompt.ts';
import { Screen, type LineKind, type Scheduler } from './screen.ts';
import { Shell, type ShellIo } from './shell.ts';
import type { Input, Output } from './streams.ts';
import type { LiveRegion, Tty } from './tty.ts';

export interface OpenApp {
  id: string;
  params: unknown;
  signal: AbortSignal;
  close: (result?: unknown) => void;
}

export interface SessionState {
  /** `prompt` waits for a command, `reading` for text that a command has asked for. */
  mode: 'prompt' | 'running' | 'reading';
  /** Text in front of the line that is being typed. */
  prompt: string;
  /** What is being typed must not be shown, because a command has asked for a secret. */
  secret: boolean;
  title: string;
  app: OpenApp | undefined;
}

export interface SessionOptions {
  schedule?: Scheduler;
  /** The shell has ended. */
  onExit(session: Session): void;
}

/** One terminal tab: a shell, a screen and the line that is being typed. */
export class Session implements Tty {
  readonly id: number;
  readonly shell: Shell;
  readonly screen: Screen;
  readonly editor: LineEditor;
  readonly state: Store<SessionState>;
  readonly system: System;
  /** Set by the UI when it knows its size. */
  columns = 80;
  rows = 24;
  readonly #options: SessionOptions;
  #running: AbortController | undefined;
  #reader: ((line: string | null) => void) | undefined;

  constructor(system: System, id: number, options: SessionOptions) {
    this.system = system;
    this.id = id;
    this.#options = options;
    this.shell = new Shell(system, { interactive: true });
    this.screen = new Screen(options.schedule);
    this.editor = new LineEditor({
      history: system.history,
      complete: (text, cursor) =>
        this.state.get().mode === 'prompt'
          ? complete(this.shell, text, cursor)
          : { start: 0, end: 0, candidates: [] },
      suggestions: () => this.state.get().mode === 'prompt' && system.settings.get().suggestions,
    });
    this.state = createStore<SessionState>({
      mode: 'running',
      prompt: '',
      secret: false,
      title: '~',
      app: undefined,
    });
  }

  /** Reads `~/.bashrc` and shows the first prompt. */
  async start(greeting = ''): Promise<void> {
    if (greeting) this.screen.write(greeting);
    const { fs } = this.shell;
    const file = this.shell.path('~/.bashrc');
    if (fs.isFile(file)) {
      this.shell.interactive = false;
      await this.shell.source(fs.readText(file), this.#io(new AbortController().signal));
      this.shell.interactive = true;
    }
    this.#showPrompt();
  }

  /** Enter. */
  async submit(): Promise<void> {
    const { mode } = this.state.get();
    if (mode === 'running') return;
    if (mode === 'reading') {
      const text = this.editor.take();
      this.#echo(text);
      this.#answer(text);
      return;
    }
    if (this.editor.state.get().search) {
      this.editor.accept();
      return;
    }
    await this.run(this.editor.take());
  }

  /** Runs a line as if somebody had typed it. */
  async run(typed: string): Promise<void> {
    if (this.state.get().mode !== 'prompt') return;
    this.screen.line(this.state.get().prompt + typed, 'prompt');
    if (typed.trim() === '') return;

    let line: string;
    try {
      line = this.system.history.expand(typed);
    } catch (error) {
      if (!(error instanceof ShellSyntaxError)) throw error;
      this.screen.line(`msh: ${error.message}`);
      return;
    }
    if (line !== typed) this.screen.line(line);
    this.system.history.add(line);

    const controller = new AbortController();
    this.#running = controller;
    this.#patch({ mode: 'running', title: titleOf(line) });
    try {
      const status = await this.shell.run(line, this.#io(controller.signal));
      this.system.events.emit('line', { text: line, status, commands: countCommands(line) });
    } catch (error) {
      if (!(error instanceof ShellExit)) throw error;
      this.#options.onExit(this);
      return;
    } finally {
      this.#running = undefined;
      this.#reader = undefined;
    }
    // After a shutdown there is nobody left who could answer.
    if (this.system.power.get() !== 'off') this.#showPrompt();
  }

  /** Ctrl+C. */
  interrupt(): void {
    const { mode, prompt } = this.state.get();
    if (mode === 'prompt') {
      if (this.editor.dismiss()) return;
      this.screen.line(`${prompt}${this.editor.take()}^C`, 'prompt');
      return;
    }
    if (mode === 'reading') this.#echo(this.editor.take(), '^C');
    else if (!this.state.get().app) this.screen.line('^C');
    this.#running?.abort();
    this.system.events.emit('interrupt', {});
  }

  /** Ctrl+D: the end of the text, or of the session. */
  endOfFile(): void {
    const { mode } = this.state.get();
    if (mode === 'reading') {
      const rest = this.editor.take();
      if (rest !== '') this.#echo(rest);
      this.#answer(rest === '' ? null : rest, true);
    } else if (mode === 'prompt' && this.editor.text === '') {
      void this.run('exit');
    }
  }

  /** Ctrl+L: an empty screen, and the line that is being typed stays. */
  wipe(): void {
    this.screen.clear();
    this.system.events.emit('clear', {});
  }

  notice(text: string, kind: LineKind = 'notice'): void {
    this.screen.line(text, kind);
  }

  /** Stops whatever is running, because the tab or the machine is going away. */
  dispose(): void {
    this.#running?.abort();
    this.state.get().app?.close();
  }

  // --- what commands see -----------------------------------------------------------------

  async ask(question: string, signal: AbortSignal): Promise<string | null> {
    return this.#read(question, signal);
  }

  live(): LiveRegion {
    return this.screen.live();
  }

  clear(): void {
    this.screen.clear();
  }

  open(id: string, params: unknown, signal: AbortSignal): Promise<unknown> {
    return new Promise((resolve) => {
      const close = (result?: unknown) => {
        signal.removeEventListener('abort', stop);
        this.#patch({ app: undefined });
        resolve(result);
      };
      const stop = () => close();
      signal.addEventListener('abort', stop, { once: true });
      this.#patch({ app: { id, params, signal, close } });
    });
  }

  // --- internals -------------------------------------------------------------------------

  #io(signal: AbortSignal): ShellIo {
    const stdout: Output = {
      isTTY: true,
      write: (text) => this.screen.write(text),
      // One turn of the event loop keeps the page alive while a command prints without end.
      drain: () => new Promise((resolve) => setTimeout(resolve, 0)),
    };
    let ended = false;
    const stdin: Input = {
      isTTY: true,
      ask: (question, { silent }) => this.#read(question, signal, silent),
      read: async () => {
        if (ended) return null;
        const line = await this.#read('', signal);
        if (line === null) return null;
        if (this.#lastWasEnd) ended = true;
        return this.#lastWasEnd ? line : `${line}\n`;
      },
    };
    return { stdin, stdout, stderr: stdout, signal, tty: this };
  }

  #lastWasEnd = false;

  /** Leaves the question and the answer on the screen, without a secret answer. */
  #echo(text: string, mark = ''): void {
    const { prompt, secret } = this.state.get();
    this.screen.line(`${prompt}${secret ? '' : text}${mark}`);
  }

  #read(prompt: string, signal: AbortSignal, secret = false): Promise<string | null> {
    return new Promise((resolve) => {
      const finish = (line: string | null) => {
        signal.removeEventListener('abort', stop);
        this.#reader = undefined;
        if (this.state.get().mode === 'reading') {
          this.#patch({ mode: 'running', prompt: '', secret: false });
        }
        resolve(line);
      };
      const stop = () => finish(null);
      signal.addEventListener('abort', stop, { once: true });
      this.#reader = finish;
      this.#patch({ mode: 'reading', prompt, secret });
    });
  }

  #answer(line: string | null, atEnd = false): void {
    this.#lastWasEnd = atEnd;
    this.#reader?.(line);
  }

  #showPrompt(): void {
    this.#patch({
      mode: 'prompt',
      prompt: renderPrompt(this.shell),
      title: tildify(this.shell.cwd, this.shell.home),
    });
  }

  #patch(change: Partial<SessionState>): void {
    this.state.set((state) => ({ ...state, ...change }));
  }
}

/** The name of the command, for the tab. */
const titleOf = (line: string): string => line.trim().split(/\s+/)[0] ?? '';

function countCommands(line: string): number {
  let longest = 1;
  let current = 1;
  for (const token of tokenize(line, { tolerant: true })) {
    if (token.type !== 'operator') continue;
    current = token.value === '|' ? current + 1 : 1;
    longest = Math.max(longest, current);
  }
  return longest;
}
