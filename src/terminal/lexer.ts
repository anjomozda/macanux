import { ShellSyntaxError } from './errors.ts';

export type WordPart =
  | { kind: 'text'; value: string; quoted: boolean }
  | { kind: 'variable'; name: string; fallback?: string; quoted: boolean }
  | { kind: 'command'; source: string; quoted: boolean };

export interface WordToken {
  type: 'word';
  parts: WordPart[];
  start: number;
  end: number;
  /** Set in tolerant mode when the line ends inside a quote. */
  openQuote?: '"' | "'";
}

export type Connector = ';' | '&&' | '||';

export interface OperatorToken {
  type: 'operator';
  value: Connector | '|';
  start: number;
  end: number;
}

export interface RedirectToken {
  type: 'redirect';
  stream: 'stdin' | 'stdout' | 'stderr' | 'both';
  append: boolean;
  /** `2>&1` has no file: it sends errors where the output already goes. */
  merge: boolean;
  start: number;
  end: number;
}

export type Token = WordToken | OperatorToken | RedirectToken;

const REDIRECTS: [text: string, token: Omit<RedirectToken, 'type' | 'start' | 'end'>][] = [
  ['2>&1', { stream: 'stderr', append: false, merge: true }],
  ['&>>', { stream: 'both', append: true, merge: false }],
  ['&>', { stream: 'both', append: false, merge: false }],
  ['2>>', { stream: 'stderr', append: true, merge: false }],
  ['2>', { stream: 'stderr', append: false, merge: false }],
  ['>>', { stream: 'stdout', append: true, merge: false }],
  ['>', { stream: 'stdout', append: false, merge: false }],
  ['<', { stream: 'stdin', append: false, merge: false }],
];

const NAME = /^[A-Za-z_][A-Za-z0-9_]*/;
const SPECIAL = /^[?$!#@0-9]/;

/**
 * Splits a command line into words, operators and redirections.
 *
 * With `tolerant` set, unfinished quotes and substitutions are accepted. Tab completion
 * needs that, because it always looks at a line somebody is still typing.
 */
export function tokenize(input: string, options: { tolerant?: boolean } = {}): Token[] {
  const tolerant = options.tolerant ?? false;
  const tokens: Token[] = [];
  let i = 0;

  const fail = (message: string): never => {
    throw new ShellSyntaxError(message);
  };

  while (i < input.length) {
    const char = input[i]!;

    if (char === '\n' || char === ';') {
      tokens.push({ type: 'operator', value: ';', start: i, end: ++i });
      continue;
    }
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    if (char === '#') {
      while (i < input.length && input[i] !== '\n') i++;
      continue;
    }

    const redirect = REDIRECTS.find(([text]) => input.startsWith(text, i));
    if (redirect) {
      const [text, token] = redirect;
      tokens.push({ type: 'redirect', ...token, start: i, end: i + text.length });
      i += text.length;
      continue;
    }

    if (char === '|' || char === '&') {
      const doubled = input[i + 1] === char;
      if (char === '&' && !doubled) {
        if (!tolerant)
          fail('background jobs are not supported yet, Macan watches one thing at a time');
        i++;
        continue;
      }
      const value = doubled ? (char === '|' ? '||' : '&&') : '|';
      tokens.push({ type: 'operator', value, start: i, end: i + value.length });
      i += value.length;
      continue;
    }

    const word = readWord(input, i, tolerant);
    tokens.push(word);
    i = word.end;
  }
  return tokens;
}

function readWord(input: string, start: number, tolerant: boolean): WordToken {
  const parts: WordPart[] = [];
  let i = start;
  let openQuote: '"' | "'" | undefined;

  const text = (value: string, quoted: boolean) => {
    const last = parts.at(-1);
    if (last?.kind === 'text' && last.quoted === quoted) last.value += value;
    else parts.push({ kind: 'text', value, quoted });
  };

  /** Reads `$name`, `${name:-fallback}` or `$(command)` at `i`. */
  const dollar = (quoted: boolean) => {
    if (input[i + 1] === '(') {
      const end = matchParen(input, i + 1);
      if (end === -1 && !tolerant) throw new ShellSyntaxError('missing ")" after "$("');
      parts.push({
        kind: 'command',
        source: input.slice(i + 2, end === -1 ? undefined : end),
        quoted,
      });
      i = end === -1 ? input.length : end + 1;
      return;
    }
    if (input[i + 1] === '{') {
      const end = input.indexOf('}', i);
      if (end === -1) {
        if (!tolerant) throw new ShellSyntaxError('missing "}" after "${"');
        text(input.slice(i), quoted);
        i = input.length;
        return;
      }
      const body = input.slice(i + 2, end);
      const match = /^([A-Za-z_][A-Za-z0-9_]*|[?$!#@0-9])(?::-(.*))?$/s.exec(body);
      if (!match) {
        if (!tolerant) throw new ShellSyntaxError(`\${${body}}: bad substitution`);
        text(input.slice(i, end + 1), quoted);
      } else {
        const part: WordPart = { kind: 'variable', name: match[1]!, quoted };
        if (match[2] !== undefined) part.fallback = match[2];
        parts.push(part);
      }
      i = end + 1;
      return;
    }
    const rest = input.slice(i + 1);
    const name = NAME.exec(rest)?.[0] ?? SPECIAL.exec(rest)?.[0];
    if (name) {
      parts.push({ kind: 'variable', name, quoted });
      i += 1 + name.length;
    } else {
      text('$', quoted);
      i++;
    }
  };

  while (i < input.length) {
    const char = input[i]!;
    if (/[\s;|&<>]/.test(char)) break;

    if (char === '\\') {
      if (i + 1 < input.length) text(input[i + 1]!, true);
      else if (!tolerant) throw new ShellSyntaxError('the line ends with a lonely "\\"');
      i += 2;
    } else if (char === "'") {
      const end = input.indexOf("'", i + 1);
      if (end === -1 && !tolerant) throw new ShellSyntaxError("missing closing quote (')");
      if (end === -1) openQuote = "'";
      text(input.slice(i + 1, end === -1 ? undefined : end), true);
      i = end === -1 ? input.length : end + 1;
    } else if (char === '"') {
      i++;
      text('', true);
      let closed = false;
      while (i < input.length) {
        const inner = input[i]!;
        if (inner === '"') {
          closed = true;
          i++;
          break;
        }
        if (inner === '\\' && '"\\$`'.includes(input[i + 1] ?? ' ')) {
          text(input[i + 1]!, true);
          i += 2;
        } else if (inner === '$') dollar(true);
        else {
          text(inner, true);
          i++;
        }
      }
      if (!closed) {
        if (!tolerant) throw new ShellSyntaxError('missing closing quote (")');
        openQuote = '"';
      }
    } else if (char === '$') {
      dollar(false);
    } else {
      text(char, false);
      i++;
    }
  }

  const token: WordToken = { type: 'word', parts, start, end: Math.min(i, input.length) };
  if (openQuote) token.openQuote = openQuote;
  return token;
}

/** Index of the bracket that closes the one at `open`, or -1. Quotes hide brackets. */
function matchParen(input: string, open: number): number {
  let depth = 0;
  let quote = '';
  for (let i = open; i < input.length; i++) {
    const char = input[i]!;
    if (quote) {
      if (char === '\\' && quote === '"') i++;
      else if (char === quote) quote = '';
    } else if (char === '\\') i++;
    else if (char === '"' || char === "'") quote = char;
    else if (char === '(') depth++;
    else if (char === ')' && --depth === 0) return i;
  }
  return -1;
}

/** The text of a word with no expansion to do, or undefined when it has some. */
export function literalOf(word: WordToken): string | undefined {
  let out = '';
  for (const part of word.parts) {
    if (part.kind !== 'text') return undefined;
    out += part.value;
  }
  return out;
}
