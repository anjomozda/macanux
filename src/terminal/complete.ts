import type { ArgSpec, Command, Completion as Offer } from '../commands/types.ts';
import { commonPrefix } from '../core/text.ts';
import { FsError } from '../filesystem/errors.ts';
import { literalOf, tokenize, type Token, type WordToken } from './lexer.ts';
import type { Shell } from './shell.ts';

export interface Candidate {
  /** What is written into the line, already escaped. */
  value: string;
  /** What is shown in the list. */
  label: string;
  summary?: string;
  /** More can follow, as after a directory, so no space is added. */
  open?: boolean;
}

export interface Completion {
  /** The part of the line that is replaced. */
  start: number;
  end: number;
  candidates: Candidate[];
}

const escape = (name: string, quote: string | undefined): string =>
  quote ? name : name.replace(/[^\w@%+=:,./~-]/g, '\\$&');

/** What the Tab key could mean at this point of the line. */
export function complete(shell: Shell, line: string, cursor: number): Completion {
  const tokens = tokenize(line.slice(0, cursor), { tolerant: true });
  const last = tokens.at(-1);
  const current = last?.type === 'word' && last.end === cursor ? last : undefined;
  const before = current ? tokens.slice(0, -1) : tokens;
  const start = current?.start ?? cursor;
  const typed = current ? textOf(current, line) : '';
  const quote = current?.openQuote;
  const result = (candidates: Candidate[]): Completion => ({
    start,
    end: cursor,
    candidates: candidates.map((candidate) => ({
      ...candidate,
      value: quote ? quote + candidate.value + (candidate.open ? '' : quote) : candidate.value,
    })),
  });

  if (/^\$\w*$/.test(typed) && quote !== "'") return result(variables(shell, typed));
  if (before.at(-1)?.type === 'redirect') return result(paths(shell, typed, quote));

  const words = commandWords(before);
  return result(argument(shell, words, typed, quote));
}

/** The words of the command under the cursor, without assignments and redirections. */
function commandWords(tokens: readonly Token[]): string[] {
  const start = tokens.findLastIndex((token) => token.type === 'operator') + 1;
  const words: string[] = [];
  for (let i = start; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token.type === 'redirect') {
      if (!token.merge) i++;
      continue;
    }
    if (token.type !== 'word') continue;
    const text = literalOf(token) ?? '';
    if (words.length === 0 && /^[A-Za-z_]\w*=/.test(text)) continue;
    words.push(text);
  }
  return words;
}

const textOf = (word: WordToken, line: string): string =>
  literalOf(word) ?? line.slice(word.start, word.end);

function argument(
  shell: Shell,
  words: readonly string[],
  typed: string,
  quote: string | undefined,
): Candidate[] {
  const [name, ...rest] = words;
  if (name === undefined)
    return typed.includes('/') ? paths(shell, typed, quote) : commands(shell, typed);

  // An alias completes like the command it stands for.
  const expanded = shell.aliases.get(name)?.split(/\s+/) ?? [name];
  const command = shell.system.commands.get(expanded[0]!);
  if (!command) return paths(shell, typed, quote);

  const specs = command.args ?? [];
  if (command.passthrough && specs[0]?.complete === 'command') {
    return argument(shell, rest, typed, quote);
  }

  const previous = rest.at(-1);
  const flag = previous?.startsWith('-') ? findFlag(command, previous) : undefined;
  if (flag?.type) return flag.choices ? words_(flag.choices, typed) : [];
  if (typed.startsWith('-')) return flags(command, typed);

  const position = positionOf(command, rest);
  const spec: ArgSpec | undefined =
    specs[position] ?? (specs.at(-1)?.many ? specs.at(-1) : undefined);
  return offer(shell, spec?.complete, typed, quote);
}

function positionOf(command: Command, words: readonly string[]): number {
  let position = 0;
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (!word.startsWith('-') || word === '-') position++;
    else if (findFlag(command, word)?.type) i++;
  }
  return position;
}

function findFlag(command: Command, word: string) {
  const flags = command.flags ?? {};
  if (word.startsWith('--')) return flags[word.slice(2)];
  return Object.values(flags).find((flag) => flag.short === word.at(-1));
}

function offer(
  shell: Shell,
  what: Offer | undefined,
  typed: string,
  quote: string | undefined,
): Candidate[] {
  switch (what) {
    case undefined:
      return [];
    case 'path':
      return paths(shell, typed, quote);
    case 'directory':
      return paths(shell, typed, quote, true);
    case 'command':
      return commands(shell, typed);
    case 'variable':
      return words_([...shell.vars.keys()].sort(), typed);
    default:
      return words_(typeof what === 'function' ? what(shell.system) : what, typed);
  }
}

const words_ = (words: readonly string[], typed: string): Candidate[] =>
  words
    .filter((word) => word.toLowerCase().startsWith(typed.toLowerCase()))
    .map((word) => ({ value: word, label: word }));

const variables = (shell: Shell, typed: string): Candidate[] =>
  words_([...shell.vars.keys()].sort(), typed.slice(1)).map(({ label }) => ({
    value: `$${label}`,
    label: `$${label}`,
  }));

function commands(shell: Shell, typed: string): Candidate[] {
  const { commands: registry } = shell.system;
  const names = new Set([...registry.names(), ...shell.aliases.keys()]);
  return [...names]
    .filter((name) => name.startsWith(typed) && name !== '.')
    .sort()
    .map((name) => {
      const summary = registry.get(name)?.summary;
      return summary ? { value: name, label: name, summary } : { value: name, label: name };
    });
}

function flags(command: Command, typed: string): Candidate[] {
  const all = Object.entries(command.flags ?? {}).map(([name, flag]) => ({
    value: `--${name}`,
    label: flag.short ? `--${name} (-${flag.short})` : `--${name}`,
    summary: flag.summary,
  }));
  all.push({ value: '--help', label: '--help', summary: 'show how to use it' });
  return all.filter(({ value }) => value.startsWith(typed));
}

function paths(
  shell: Shell,
  typed: string,
  quote: string | undefined,
  onlyDirectories = false,
): Candidate[] {
  if (typed === '~') return [{ value: '~/', label: '~/', open: true }];
  const slash = typed.lastIndexOf('/') + 1;
  const parent = typed.slice(0, slash);
  const prefix = typed.slice(slash);
  try {
    return shell.fs
      .readdir(shell.path(parent || '.'))
      .filter(({ name }) => name.startsWith(prefix))
      .filter(({ name }) => prefix.startsWith('.') || !name.startsWith('.'))
      .filter(({ kind }) => !onlyDirectories || kind === 'dir')
      .map(({ name, kind }) => {
        const value = escape(parent + name, quote);
        return kind === 'dir'
          ? { value: `${value}/`, label: `${name}/`, open: true }
          : { value, label: name };
      });
  } catch (error) {
    if (error instanceof FsError) return [];
    throw error;
  }
}

/** Puts a candidate into the line. */
export function applyCandidate(
  line: string,
  { start, end }: Completion,
  candidate: Candidate,
): { text: string; cursor: number } {
  const rest = line.slice(end);
  const space = candidate.open || rest.startsWith(' ') ? '' : ' ';
  const text = line.slice(0, start) + candidate.value + space;
  return { text: text + rest, cursor: text.length };
}

/** The longest text that all candidates agree on. */
export const sharedPrefix = (candidates: readonly Candidate[]): string =>
  commonPrefix(candidates.map(({ value }) => value));
