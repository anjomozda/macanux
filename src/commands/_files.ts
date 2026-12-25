import { FsError } from '../filesystem/errors.ts';
import { readAll, readLines } from '../terminal/streams.ts';
import type { CommandContext, FlagSpecs } from './types.ts';

type Context<F extends FlagSpecs> = Pick<
  CommandContext<F>,
  'args' | 'stdin' | 'fs' | 'path' | 'complain'
>;

/** Runs `work` and reports a filesystem problem under the name the user typed. */
export function attempt(
  context: Pick<CommandContext, 'complain'>,
  label: string,
  work: () => void,
): boolean {
  try {
    work();
    return true;
  } catch (error) {
    if (!(error instanceof FsError)) throw error;
    context.complain(`${label}: ${error.reason}`);
    return false;
  }
}

export interface Source {
  /** As typed. `-` is standard input. */
  name: string;
  text: string;
}

/** The named files one after another, or standard input when no file is named. */
export async function* sources<F extends FlagSpecs>(
  context: Context<F>,
  names: readonly string[] = context.args,
): AsyncGenerator<Source> {
  for (const name of names.length > 0 ? names : ['-']) {
    if (name === '-') {
      yield { name, text: await readAll(context.stdin) };
      continue;
    }
    let text = '';
    const read = () => {
      text = context.fs.readText(context.path(name));
    };
    if (attempt(context, name, read)) yield { name, text };
  }
}

/** Like `sources`, for commands that care about bytes and not about text. */
export async function* byteSources<F extends FlagSpecs>(
  context: Context<F>,
  names: readonly string[] = context.args,
): AsyncGenerator<{ name: string; data: Uint8Array }> {
  for (const name of names.length > 0 ? names : ['-']) {
    if (name === '-') {
      yield { name, data: new TextEncoder().encode(await readAll(context.stdin)) };
      continue;
    }
    let data = new Uint8Array();
    const read = () => {
      data = Uint8Array.from(context.fs.readBytes(context.path(name)));
    };
    if (attempt(context, name, read)) yield { name, data };
  }
}

/** The text in some bytes, or nothing when they are something else than UTF-8. */
export function textOf(data: Uint8Array): string | undefined {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data);
  } catch {
    return undefined;
  }
}

/** All lines of all inputs. Standard input is passed on as it arrives. */
export async function* inputLines<F extends FlagSpecs>(
  context: Context<F>,
  names: readonly string[] = context.args,
): AsyncGenerator<string> {
  if (names.length === 0) {
    yield* readLines(context.stdin);
    return;
  }
  for await (const { text } of sources(context, names)) yield* splitLines(text);
}

/** Lines without the empty one that a trailing newline would leave behind. */
export function splitLines(text: string): string[] {
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

/** Wraps a file name in quotes when a shell would otherwise take it apart. */
export const quote = (name: string): string =>
  /^[\w@%+=:,./~-]+$/.test(name) ? name : `'${name.replaceAll("'", `'\\''`)}'`;
