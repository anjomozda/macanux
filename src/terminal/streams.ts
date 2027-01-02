import type { FileSystem } from '../filesystem/vfs.ts';
import { Interrupted, PipeClosed } from './errors.ts';

export interface Output {
  /** True when a person is watching. Commands drop colours and columns when it is false. */
  readonly isTTY: boolean;
  write(text: string): void;
  /**
   * Resolves once the other side can take more. A command that prints in a loop must await
   * this, otherwise the reader never gets a turn.
   */
  drain(): Promise<void>;
}

export interface Input {
  readonly isTTY: boolean;
  /** The next chunk of text, or null at the end. */
  read(): Promise<string | null>;
  /** Puts back what was read too far, so that the next reader gets it. */
  unread?(text: string): void;
  /**
   * Only a keyboard has this: a question and one line as the answer. Null means Ctrl+D.
   * With `silent` the answer is not shown.
   */
  ask?(question: string, options: { silent: boolean }): Promise<string | null>;
}

const HIGH_WATER = 64 * 1024;

const nextTurn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Connects the output of one command to the input of the next. */
export class Pipe implements Output, Input {
  readonly isTTY = false;
  #chunks: string[] = [];
  #size = 0;
  #ended = false;
  #cancelled = false;
  #wakeReader: (() => void) | undefined;
  #wakeWriter: (() => void) | undefined;

  write(text: string): void {
    if (this.#cancelled) throw new PipeClosed();
    if (this.#ended || text === '') return;
    this.#chunks.push(text);
    this.#size += text.length;
    this.#wakeReader?.();
  }

  async drain(): Promise<void> {
    if (this.#cancelled) throw new PipeClosed();
    if (this.#size < HIGH_WATER) return nextTurn();
    await new Promise<void>((resolve) => (this.#wakeWriter = resolve));
    if (this.#cancelled as boolean) throw new PipeClosed();
  }

  /** The writer is done. */
  end(): void {
    this.#ended = true;
    this.#wakeReader?.();
  }

  /** The reader is done, whether or not there is more. */
  cancel(): void {
    this.#cancelled = true;
    this.#chunks = [];
    this.#size = 0;
    this.#wakeWriter?.();
  }

  async read(): Promise<string | null> {
    while (this.#chunks.length === 0) {
      if (this.#ended || this.#cancelled) return null;
      await new Promise<void>((resolve) => (this.#wakeReader = resolve));
      this.#wakeReader = undefined;
    }
    const text = this.#chunks.join('');
    this.#chunks = [];
    this.#size = 0;
    this.#wakeWriter?.();
    this.#wakeWriter = undefined;
    return text;
  }

  unread(text: string): void {
    if (text === '' || this.#cancelled) return;
    this.#chunks.unshift(text);
    this.#size += text.length;
  }
}

/** Collects output in memory: `$(...)`, redirections and tests. */
export class Capture implements Output {
  readonly isTTY: boolean;
  text = '';

  constructor(isTTY = false) {
    this.isTTY = isTTY;
  }

  write(text: string): void {
    this.text += text;
  }

  drain(): Promise<void> {
    return nextTurn();
  }
}

/** `>` and `>>`. Text is collected and reaches the disk whenever the command pauses. */
export class FileOutput implements Output {
  readonly isTTY = false;
  readonly #fs: FileSystem;
  readonly #path: string;
  #buffer = '';

  constructor(fs: FileSystem, path: string, append: boolean) {
    this.#fs = fs;
    this.#path = path;
    // Opening the file already creates or empties it, and fails early when it must not.
    fs.writeFile(path, '', { append });
  }

  write(text: string): void {
    this.#buffer += text;
    if (this.#buffer.length > HIGH_WATER) this.close();
  }

  async drain(): Promise<void> {
    this.close();
    await nextTurn();
  }

  close(): void {
    if (this.#buffer === '') return;
    const text = this.#buffer;
    this.#buffer = '';
    this.#fs.writeFile(this.#path, text, { append: true });
  }
}

/** Stands between a command and its output so that the output can be taken away. */
export class Gate implements Output {
  readonly isTTY: boolean;
  readonly #output: Output;
  #open = true;

  constructor(output: Output) {
    this.isTTY = output.isTTY;
    this.#output = output;
  }

  write(text: string): void {
    if (!this.#open) throw new Interrupted();
    this.#output.write(text);
  }

  async drain(): Promise<void> {
    if (!this.#open) throw new Interrupted();
    await this.#output.drain();
    if (!(this.#open as boolean)) throw new Interrupted();
  }

  close(): void {
    this.#open = false;
  }
}

/** Input with fixed content. */
export class TextInput implements Input {
  readonly isTTY = false;
  #text: string | null;

  constructor(text: string) {
    this.#text = text === '' ? null : text;
  }

  async read(): Promise<string | null> {
    const text = this.#text;
    this.#text = null;
    return text;
  }

  unread(text: string): void {
    if (text !== '') this.#text = text + (this.#text ?? '');
  }
}

/**
 * One line without its end, or null when there is nothing left. The rest stays where it was.
 * A keyboard hands over one line at a time, other inputs need `unread` for that.
 */
export async function readLine(input: Input): Promise<string | null> {
  let line = '';
  for (let chunk = await input.read(); chunk !== null; chunk = await input.read()) {
    const end = chunk.indexOf('\n');
    if (end === -1) {
      line += chunk;
      continue;
    }
    input.unread?.(chunk.slice(end + 1));
    return line + chunk.slice(0, end);
  }
  return line === '' ? null : line;
}

export async function readAll(input: Input): Promise<string> {
  let out = '';
  for (let chunk = await input.read(); chunk !== null; chunk = await input.read()) out += chunk;
  return out;
}

/** Splits input into lines as it arrives, without waiting for the end. */
export async function* readLines(input: Input): AsyncGenerator<string> {
  let rest = '';
  for (let chunk = await input.read(); chunk !== null; chunk = await input.read()) {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop() ?? '';
    yield* lines;
  }
  if (rest) yield rest;
}
