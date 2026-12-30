/** The formatting of printf, as the original does it. It knows nothing about commands. */

export interface Printed {
  text: string;
  /** Things that were wrong but did not stop it, in the order they were met. */
  problems: string[];
  /** Arguments that a format without any conversion had no use for. */
  unused: string[];
}

/** Wider than this is a mistake and not a layout. */
const WIDEST = 10_000;
/** More places than a double has, and as many as `toFixed` gives. */
const PLACES = 100;

const SIMPLE: Record<string, string> = {
  '\\': '\\',
  a: '\u0007',
  b: '\b',
  e: '\u001b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
  v: '\v',
  '"': '"',
};

/** `\x41` and `\101` are bytes. Several in a row may be one letter in UTF-8. */
const ESCAPE = /((?:\\x[\da-fA-F]{1,2}|\\[0-7]{1,3})+)|\\(c|.)/gs;
/** In the argument of `%b` an octal byte may also be written with a zero in front. */
const ESCAPE_B = /((?:\\x[\da-fA-F]{1,2}|\\0[0-7]{0,3}|\\[1-7][0-7]{0,2})+)|\\(c|.)/gs;

const bytes = (run: string): string =>
  new TextDecoder().decode(
    Uint8Array.from(run.split('\\').slice(1), (code) =>
      code.startsWith('x') ? Number.parseInt(code.slice(1), 16) : Number.parseInt(code, 8),
    ),
  );

/** Replaces the escapes. `stop` is set by `\c`, after which nothing more is printed. */
function unescape(source: string, pattern: RegExp): { text: string; stop: boolean } {
  let stop = false;
  let end = source.length;
  const text = source.replace(pattern, (all, run: string, letter: string, at: number) => {
    if (stop) return all;
    if (run) return bytes(run);
    if (letter !== 'c') return SIMPLE[letter] ?? all;
    stop = true;
    end = at;
    return all;
  });
  // What stands before `\c` may have changed its length, what stands after it has not.
  return { text: stop ? text.slice(0, text.length - (source.length - end)) : text, stop };
}

/** Rounds a row of digits to `keep` of them. A half goes to the even neighbour, as in C. */
function round(digits: string, keep: number): string {
  const kept = digits.slice(0, keep);
  const rest = digits.slice(keep);
  const half = `5${'0'.repeat(Math.max(0, rest.length - 1))}`;
  const up = rest > half || (rest === half && Number(kept.at(-1) ?? 0) % 2 === 1);
  if (!up) return kept;
  const raised = (BigInt(kept || '0') + 1n).toString();
  return raised.padStart(keep, '0');
}

/** `%f` without its sign. */
function fixed(value: number, places: number, alternate: boolean): string {
  // From here on a double has no places behind the point, and `toFixed` gives up.
  const exact = value < 1e21 ? value.toFixed(PLACES) : `${BigInt(value)}.${'0'.repeat(PLACES)}`;
  const [whole, fraction] = exact.split('.') as [string, string];
  const digits = round(whole + fraction, whole.length + places);
  const point = digits.length - places;
  if (places === 0) return digits + (alternate ? '.' : '');
  return `${digits.slice(0, point)}.${digits.slice(point)}`;
}

/** `%e` without its sign. */
function exponential(value: number, places: number, alternate: boolean): string {
  const [mantissa, power] = value.toExponential(PLACES).split('e') as [string, string];
  let digits = round(mantissa.replace('.', ''), places + 1);
  let exponent = Number(power);
  if (digits.length > places + 1) {
    digits = digits.slice(0, -1);
    exponent++;
  }
  const point = places > 0 || alternate ? '.' : '';
  const sign = exponent < 0 ? '-' : '+';
  return `${digits[0]!}${point}${digits.slice(1)}e${sign}${String(Math.abs(exponent)).padStart(2, '0')}`;
}

const code = (text: string): number | undefined =>
  /^['"]./su.test(text) ? text.codePointAt(1) : undefined;

/** Decimal, `0x1f`, `017` and `'a`. Undefined for everything else. */
function integer(text: string): bigint | undefined {
  const letter = code(text);
  if (letter !== undefined) return BigInt(letter);
  const match = /^\s*([+-]?)(0[xX][\da-fA-F]+|0[0-7]*|[1-9]\d*)$/.exec(text);
  if (!match) return undefined;
  const [, sign, digits] = match as unknown as [string, string, string];
  const value = BigInt(/^0[0-7]+$/.test(digits) ? `0o${digits.slice(1)}` : digits);
  const signed = sign === '-' ? -value : value;
  return signed >= -(2n ** 63n) && signed < 2n ** 64n ? signed : undefined;
}

function float(text: string): number | undefined {
  const letter = code(text);
  if (letter !== undefined) return letter;
  const match = /^\s*([+-]?)(.*)$/s.exec(text)!;
  const [, sign, rest] = match as unknown as [string, string, string];
  let value: number;
  if (/^inf(inity)?$/i.test(rest)) value = Infinity;
  else if (/^nan$/i.test(rest)) value = Number.NaN;
  else if (/^(0x[\da-f]+|(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?)$/i.test(rest)) value = Number(rest);
  else return undefined;
  return sign === '-' ? -value : value;
}

interface Spec {
  flags: string;
  width: number;
  precision: number | undefined;
}

function pad({ flags, width }: Spec, prefix: string, body: string, zeros: boolean): string {
  const missing = Math.max(0, width - [...prefix, ...body].length);
  if (flags.includes('-')) return prefix + body + ' '.repeat(missing);
  if (zeros && flags.includes('0')) return prefix + '0'.repeat(missing) + body;
  return ' '.repeat(missing) + prefix + body;
}

const signOf = (negative: boolean, flags: string): string =>
  negative ? '-' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '';

function formatInteger(spec: Spec, type: string, value: bigint): string {
  const { flags, precision } = spec;
  const signed = type === 'd' || type === 'i';
  const radix = signed ? 10 : type === 'o' ? 8 : 16;
  // A negative number in hex or octal shows its 64 bits.
  const shown = signed ? (value < 0n ? -value : value) : BigInt.asUintN(64, value);
  let digits = shown === 0n && precision === 0 ? '' : shown.toString(radix);
  digits = digits.padStart(precision ?? 0, '0');
  if (type === 'X') digits = digits.toUpperCase();
  let prefix = signed ? signOf(value < 0n, flags) : '';
  if (flags.includes('#') && type === 'o' && !digits.startsWith('0')) digits = `0${digits}`;
  if (flags.includes('#') && (type === 'x' || type === 'X') && shown !== 0n) prefix = `0${type}`;
  return pad(spec, prefix, digits, precision === undefined);
}

function formatFloat(spec: Spec, type: string, value: number): string {
  const { flags, precision = 6 } = spec;
  const negative = value < 0 || Object.is(value, -0);
  const size = Math.abs(value);
  const places = Math.min(precision, PLACES);
  const alternate = flags.includes('#');
  let body: string;
  if (!Number.isFinite(size)) body = Number.isNaN(size) ? 'nan' : 'inf';
  else if (type === 'f' || type === 'F') body = fixed(size, places, alternate);
  else body = exponential(size, places, alternate);
  if (type === 'F' || type === 'E') body = body.toUpperCase();
  return pad(spec, signOf(negative, flags), body, Number.isFinite(size));
}

const CONVERSION = /%([-+ #0]*)(\*|\d*)(?:\.(\*|-?\d*))?(.?)/gs;

export function printf(format: string, args: readonly string[]): Printed {
  const problems: string[] = [];
  const queue = [...args];
  let text = '';
  let stopped = false;

  const number = <T>(read: (value: string) => T | undefined, zero: T): T => {
    const argument = queue.shift();
    if (argument === undefined) return zero;
    const value = read(argument);
    if (value !== undefined) return value;
    problems.push(`${argument === '' ? "''" : argument}: not a number`);
    return zero;
  };

  /** A width or precision, written down or taken from the arguments. */
  const size = (written: string): number => {
    const value = written === '*' ? Number(number(integer, 0n)) : Number(written);
    if (Math.abs(value) <= WIDEST) return value;
    problems.push(`${value}: too wide`);
    return 0;
  };

  const literal = (part: string) => {
    const plain = unescape(part, ESCAPE);
    text += plain.text;
    stopped = plain.stop;
  };

  /** Goes through the format once. */
  const pass = (): void => {
    let last = 0;
    for (const match of format.matchAll(CONVERSION)) {
      literal(format.slice(last, match.index));
      if (stopped) return;
      last = match.index + match[0].length;
      const [all, flags = '', width = '', precision, type = ''] = match;
      if (type === '%') {
        text += '%';
        continue;
      }
      if (!/^[sbcdioxXfFeE]$/.test(type)) {
        problems.push(`${all}: I do not know this conversion`);
        stopped = true;
        return;
      }
      const spec: Spec = { flags, width: size(width), precision: undefined };
      if (spec.width < 0) {
        spec.flags += '-';
        spec.width = -spec.width;
      }
      if (precision !== undefined) {
        const places = size(precision);
        // A negative precision counts as none.
        if (places >= 0) spec.precision = places;
      }
      if (type === 's' || type === 'b') {
        const argument = queue.shift() ?? '';
        const value = type === 'b' ? unescape(argument, ESCAPE_B) : { text: argument, stop: false };
        const cut = [...value.text].slice(0, spec.precision).join('');
        text += pad(spec, '', cut, false);
        stopped = value.stop;
        if (stopped) return;
      } else if (type === 'c') {
        text += pad(spec, '', [...(queue.shift() ?? '')][0] ?? '', false);
      } else if (/[fFeE]/.test(type)) {
        text += formatFloat(spec, type, number(float, 0));
      } else {
        text += formatInteger(spec, type, number(integer, 0n));
      }
    }
    literal(format.slice(last));
  };

  let before: number;
  do {
    before = queue.length;
    pass();
    // As long as there are arguments left, and the format takes some of them.
  } while (!stopped && queue.length > 0 && queue.length < before);

  return { text, problems, unused: stopped ? [] : queue };
}
