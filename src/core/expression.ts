/**
 * A calculator that reads its input itself. What somebody types is never run as code.
 *
 *   sum     = product { ( "+" | "-" ) product }
 *   product = sign { [ "*" | "/" | "%" ] sign }      without a sign it multiplies: 2pi, 2(3+4)
 *   sign    = ( "+" | "-" ) sign | power
 *   power   = atom [ "^" sign ]                      from right to left: 2^3^2 is 2^9
 *   atom    = number | constant | function "(" sum { "," sum } ")" | "(" sum ")"
 */
import { closest } from './text.ts';

export class ExpressionError extends Error {
  override name = 'ExpressionError';
  /** Index of the character that is to blame. */
  readonly position: number;

  constructor(message: string, position: number) {
    super(message);
    this.position = position;
  }
}

const CONSTANTS: Readonly<Record<string, number>> = {
  pi: Math.PI,
  π: Math.PI,
  tau: 2 * Math.PI,
  e: Math.E,
  phi: (1 + Math.sqrt(5)) / 2,
};

interface Operation {
  run: (...values: number[]) => number;
  /** Takes one value, unless it says otherwise. */
  many?: true;
}

const FUNCTIONS: Readonly<Record<string, Operation>> = {
  sqrt: { run: Math.sqrt },
  cbrt: { run: Math.cbrt },
  abs: { run: Math.abs },
  round: { run: Math.round },
  floor: { run: Math.floor },
  ceil: { run: Math.ceil },
  trunc: { run: Math.trunc },
  sin: { run: Math.sin },
  cos: { run: Math.cos },
  tan: { run: Math.tan },
  asin: { run: Math.asin },
  acos: { run: Math.acos },
  atan: { run: Math.atan },
  ln: { run: Math.log },
  log: { run: Math.log10 },
  log2: { run: Math.log2 },
  exp: { run: Math.exp },
  rad: { run: (degrees) => (degrees / 180) * Math.PI },
  deg: { run: (radians) => (radians / Math.PI) * 180 },
  min: { run: Math.min, many: true },
  max: { run: Math.max, many: true },
  hypot: { run: Math.hypot, many: true },
};

/** Names somebody may use, for the manual. */
export const FUNCTION_NAMES: readonly string[] = Object.keys(FUNCTIONS);

interface Token {
  kind: 'number' | 'name' | 'sign' | 'end';
  text: string;
  position: number;
}

const NUMBER = /0x[\da-f]+|0b[01]+|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy;
const NAME = /[a-zπ]\w*/iy;
const SIGN = /\*\*|[-+*/%^(),×÷−]/y;

/** Signs people paste from elsewhere. */
const SAME: Readonly<Record<string, string>> = {
  '**': '^',
  '×': '*',
  '÷': '/',
  '−': '-',
};

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let position = 0;
  const read = (pattern: RegExp): string | undefined => {
    pattern.lastIndex = position;
    return pattern.exec(source)?.[0];
  };
  while (position < source.length) {
    if (/\s/.test(source[position]!)) {
      position++;
      continue;
    }
    const number = read(NUMBER);
    const name = number === undefined ? read(NAME) : undefined;
    const text = number ?? name ?? read(SIGN);
    if (text === undefined) {
      const char = String.fromCodePoint(source.codePointAt(position)!);
      throw new ExpressionError(`"${char}" has no place in a calculation`, position);
    }
    tokens.push({
      kind: number !== undefined ? 'number' : name !== undefined ? 'name' : 'sign',
      text: SAME[text] ?? text,
      position,
    });
    position += text.length;
  }
  tokens.push({ kind: 'end', text: '', position });
  return tokens;
}

/** Nobody needs more brackets than this, and the call stack has an end. */
const MAX_DEPTH = 200;

export function evaluate(source: string): number {
  const tokens = tokenize(source);
  let at = 0;
  let depth = 0;

  const fail = (message: string, position = tokens[at]!.position): never => {
    throw new ExpressionError(message, position);
  };
  const next = () => tokens[at++]!;
  const isSign = (...signs: string[]) =>
    tokens[at]!.kind === 'sign' && signs.includes(tokens[at]!.text);
  const close = (open: number) => {
    if (!isSign(')')) fail('this bracket is never closed', open);
    at++;
  };

  function sum(): number {
    if (++depth > MAX_DEPTH) fail('too many brackets inside of each other');
    let value = product();
    while (isSign('+', '-')) value = next().text === '+' ? value + product() : value - product();
    depth--;
    return value;
  }

  function product(): number {
    let value = sign();
    for (;;) {
      if (isSign('*', '/', '%')) {
        const { text, position } = next();
        const other = sign();
        if (text === '*') value *= other;
        else if (other === 0) fail('nothing can be divided by zero', position);
        else value = text === '/' ? value / other : value % other;
      } else if (['number', 'name'].includes(tokens[at]!.kind) || isSign('(')) {
        if (tokens[at]!.kind === 'number') fail('there is a sign missing between two numbers');
        value *= power();
      } else return value;
    }
  }

  function sign(): number {
    let negative = false;
    while (isSign('+', '-')) if (next().text === '-') negative = !negative;
    const value = power();
    return negative ? -value : value;
  }

  function power(): number {
    const base = atom();
    if (!isSign('^')) return base;
    at++;
    return base ** sign();
  }

  function atom(): number {
    const { kind, text, position } = tokens[at]!;
    if (kind === 'number') {
      at++;
      return Number(text);
    }
    if (kind === 'name') {
      at++;
      return named(text, position);
    }
    if (isSign('(')) {
      at++;
      const value = sum();
      close(position);
      return value;
    }
    return fail(kind === 'end' ? 'something is missing at the end' : 'a number is missing here');
  }

  function named(text: string, position: number): number {
    const name = text.toLowerCase();
    if (Object.hasOwn(CONSTANTS, name)) return CONSTANTS[name]!;
    if (!Object.hasOwn(FUNCTIONS, name)) {
      const suggestion = closest(name, [...Object.keys(CONSTANTS), ...FUNCTION_NAMES]);
      return fail(
        `I do not know "${text}"${suggestion ? `. Did you mean ${suggestion}?` : ''}`,
        position,
      );
    }
    const { run, many } = FUNCTIONS[name]!;
    if (!isSign('(')) fail(`${name} needs brackets, like ${name}(9)`, position);
    const open = next().position;
    const values = [sum()];
    while (isSign(',')) {
      at++;
      values.push(sum());
    }
    close(open);
    if (values.length > 1 && !many)
      fail(`${name} takes one number, not ${values.length}`, position);
    return run(...values);
  }

  if (tokens.length === 1) fail('there is nothing to work out', 0);
  const value = sum();
  if (isSign(')')) fail('this bracket was never opened');
  if (tokens[at]!.kind !== 'end') fail(`"${tokens[at]!.text}" is not expected here`);
  if (Number.isNaN(value)) fail('the result is not a real number', 0);
  if (!Number.isFinite(value)) fail('the result is too large', 0);
  return value;
}

/** 0.1 + 0.2 is 0.3 for people. Digits that are only noise are left out. */
export function formatNumber(value: number): string {
  if (Number.isSafeInteger(value)) return String(value);
  const rounded = Number(value.toPrecision(12));
  // From here on the last digits of a whole number would be made up.
  return Math.abs(rounded) > Number.MAX_SAFE_INTEGER ? rounded.toExponential() : String(rounded);
}
