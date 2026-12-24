import { ShellSyntaxError } from './errors.ts';
import {
  tokenize,
  type Connector,
  type RedirectToken,
  type Token,
  type WordToken,
} from './lexer.ts';

export interface Assignment {
  name: string;
  value: WordToken;
}

export interface Redirect {
  stream: RedirectToken['stream'];
  append: boolean;
  merge: boolean;
  file?: WordToken;
}

export interface SimpleCommand {
  assignments: Assignment[];
  words: WordToken[];
  redirects: Redirect[];
}

export interface Pipeline {
  /** How this pipeline is tied to the one before it. */
  connector: Connector;
  commands: SimpleCommand[];
}

const ASSIGNMENT = /^([A-Za-z_][A-Za-z0-9_]*)=/;

export function parse(input: string, aliases?: ReadonlyMap<string, string>): Pipeline[] {
  const tokens = tokenize(input);
  return build(aliases ? expandAliases(tokens, aliases) : tokens);
}

/**
 * Replaces aliases where a command name is expected. An alias may mention itself
 * (`alias ls='ls -a'`), so a name is never expanded twice on the same way down.
 */
export function expandAliases(
  tokens: Token[],
  aliases: ReadonlyMap<string, string>,
  active: ReadonlySet<string> = new Set(),
): Token[] {
  const out: Token[] = [];
  let commandExpected = true;
  for (const token of tokens) {
    if (token.type === 'word' && commandExpected) {
      const part = token.parts[0];
      const plain = token.parts.length === 1 && part?.kind === 'text' && !part.quoted;
      const name = plain ? part.value : undefined;
      const value = name === undefined ? undefined : aliases.get(name);
      if (name !== undefined && value !== undefined && !active.has(name)) {
        out.push(...expandAliases(tokenize(value), aliases, new Set([...active, name])));
        commandExpected = false;
        continue;
      }
      commandExpected = plain && ASSIGNMENT.test(part.value);
    } else if (token.type === 'operator') {
      commandExpected = true;
    }
    out.push(token);
  }
  return out;
}

function build(tokens: Token[]): Pipeline[] {
  const pipelines: Pipeline[] = [];
  let connector: Connector = ';';
  let commands: SimpleCommand[] = [];
  let current: SimpleCommand = { assignments: [], words: [], redirects: [] };
  let dangling: string | undefined;

  const isEmpty = (command: SimpleCommand) =>
    command.words.length + command.assignments.length + command.redirects.length === 0;

  const endCommand = (operator: string) => {
    if (isEmpty(current)) throw new ShellSyntaxError(`nothing in front of "${operator}"`);
    commands.push(current);
    current = { assignments: [], words: [], redirects: [] };
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token.type === 'operator') {
      if (token.value === '|') {
        endCommand('|');
        dangling = '|';
        continue;
      }
      if (token.value === ';' && isEmpty(current) && commands.length === 0 && !dangling) continue;
      endCommand(token.value);
      pipelines.push({ connector, commands });
      commands = [];
      connector = token.value;
      dangling = token.value === ';' ? undefined : token.value;
      continue;
    }
    dangling = undefined;

    if (token.type === 'redirect') {
      const redirect: Redirect = {
        stream: token.stream,
        append: token.append,
        merge: token.merge,
      };
      if (!token.merge) {
        const file = tokens[i + 1];
        if (file?.type !== 'word') throw new ShellSyntaxError('a redirection needs a file name');
        redirect.file = file;
        i++;
      }
      current.redirects.push(redirect);
      continue;
    }

    const assignment = current.words.length === 0 ? asAssignment(token) : undefined;
    if (assignment) current.assignments.push(assignment);
    else current.words.push(token);
  }

  if (dangling) throw new ShellSyntaxError(`nothing after "${dangling}"`);
  if (!isEmpty(current)) commands.push(current);
  if (commands.length > 0) pipelines.push({ connector, commands });
  return pipelines;
}

function asAssignment(word: WordToken): Assignment | undefined {
  const [first, ...rest] = word.parts;
  if (first?.kind !== 'text' || first.quoted) return undefined;
  const match = ASSIGNMENT.exec(first.value);
  if (!match) return undefined;
  const value = first.value.slice(match[0].length);
  const parts = value ? [{ ...first, value }, ...rest] : rest;
  return { name: match[1]!, value: { ...word, parts } };
}
