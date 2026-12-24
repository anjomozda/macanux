import { expandGlob } from '../filesystem/glob.ts';
import type { FileSystem } from '../filesystem/vfs.ts';
import type { WordPart, WordToken } from './lexer.ts';

export interface ExpansionContext {
  fs: FileSystem;
  cwd: string;
  home: string;
  variable(name: string): string | undefined;
  /** Runs `$(...)` and returns what it printed. */
  substitute(source: string): Promise<string>;
  /** Leaves `*`, `?` and `[` alone. */
  literal?: boolean;
}

/** A piece of a field. Only unquoted pieces may act as glob patterns. */
interface Piece {
  text: string;
  active: boolean;
}

/** Expands one word to zero or more arguments: braces, `~`, variables, commands, globs. */
export async function expandWord(word: WordToken, context: ExpansionContext): Promise<string[]> {
  const out: string[] = [];
  for (const parts of expandBraces(word.parts)) {
    for (const field of await splitFields(parts, context)) out.push(...glob(field, context));
  }
  return out;
}

export async function expandWords(
  words: readonly WordToken[],
  context: ExpansionContext,
): Promise<string[]> {
  const out: string[] = [];
  for (const word of words) out.push(...(await expandWord(word, context)));
  return out;
}

/** Expansion for places that take exactly one value: assignments and redirections. */
export async function expandToString(word: WordToken, context: ExpansionContext): Promise<string> {
  let out = '';
  for (const [index, part] of word.parts.entries()) {
    out += await valueOf(part, context, index === 0);
  }
  return out;
}

async function valueOf(part: WordPart, context: ExpansionContext, first = false): Promise<string> {
  switch (part.kind) {
    case 'text':
      return first && !part.quoted ? expandTilde(part.value, context) : part.value;
    case 'variable': {
      const value = context.variable(part.name);
      return value === undefined || value === '' ? (part.fallback ?? value ?? '') : value;
    }
    case 'command':
      return (await context.substitute(part.source)).replace(/\n+$/, '');
  }
}

const expandTilde = (text: string, context: ExpansionContext): string =>
  text === '~' || text.startsWith('~/') ? context.home + text.slice(1) : text;

async function splitFields(parts: WordPart[], context: ExpansionContext): Promise<Piece[][]> {
  const fields: Piece[][] = [];
  let current: Piece[] | undefined;
  const add = (piece: Piece) => (current ??= []).push(piece);

  for (const [index, part] of parts.entries()) {
    const value = await valueOf(part, context, index === 0);
    if (part.kind === 'text') {
      add({ text: value, active: !part.quoted });
    } else if (part.quoted) {
      add({ text: value, active: false });
    } else {
      // Unquoted results are split on whitespace, so `for f in $FILES` style lists work.
      const words = value.split(/\s+/);
      for (const [position, text] of words.entries()) {
        if (position > 0 && current) {
          fields.push(current);
          current = undefined;
        }
        if (text) add({ text, active: true });
      }
    }
  }
  if (current) fields.push(current);
  return fields;
}

function glob(field: Piece[], context: ExpansionContext): string[] {
  const literal = field.map((piece) => piece.text).join('');
  if (context.literal) return [literal];
  if (!field.some((piece) => piece.active && /[*?[]/.test(piece.text))) return [literal];
  // A quoted star is just a star: putting it in brackets makes it match only itself.
  const pattern = field
    .map((piece) => (piece.active ? piece.text : piece.text.replace(/[*?[]/g, '[$&]')))
    .join('');
  const matches = expandGlob(context.fs, context.cwd, pattern);
  return matches.length > 0 ? matches : [literal];
}

/** `{a,b}` and `{1..5}` inside one unquoted piece of text. */
function expandBraces(parts: WordPart[]): WordPart[][] {
  for (const [index, part] of parts.entries()) {
    if (part.kind !== 'text' || part.quoted) continue;
    const match = /^(.*?)\{([^{}]*)\}(.*)$/s.exec(part.value);
    if (!match) continue;
    const [, before = '', body = '', after = ''] = match;
    const choices = braceChoices(body);
    if (!choices) continue;
    return choices.flatMap((choice) =>
      expandBraces([
        ...parts.slice(0, index),
        { ...part, value: before + choice + after },
        ...parts.slice(index + 1),
      ]),
    );
  }
  return [parts];
}

function braceChoices(body: string): string[] | undefined {
  const range = /^(-?\d+)\.\.(-?\d+)$/.exec(body);
  if (range) {
    const from = Number(range[1]);
    const to = Number(range[2]);
    const count = Math.min(Math.abs(to - from) + 1, 1000);
    return Array.from({ length: count }, (_, i) => String(from <= to ? from + i : from - i));
  }
  return body.includes(',') ? body.split(',') : undefined;
}
