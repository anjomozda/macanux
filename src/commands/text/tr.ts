import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const ESCAPES: Readonly<Record<string, string>> = { n: '\n', t: '\t', r: '\r', 0: '\0' };

const span = (from: string, to: string): string[] => {
  const [first, last] = [from.codePointAt(0)!, to.codePointAt(0)!];
  if (first > last) throw new UsageError(`the range ${from}-${to} is backwards`);
  return Array.from({ length: last - first + 1 }, (_, i) => String.fromCodePoint(first + i));
};

const UPPER = span('A', 'Z');
const LOWER = span('a', 'z');
const DIGITS = span('0', '9');
const CLASSES: Readonly<Record<string, readonly string[]>> = {
  upper: UPPER,
  lower: LOWER,
  alpha: [...UPPER, ...LOWER],
  digit: DIGITS,
  alnum: [...DIGITS, ...UPPER, ...LOWER],
  xdigit: [...DIGITS, ...span('A', 'F'), ...span('a', 'f')],
  space: ['\t', '\n', '\v', '\f', '\r', ' '],
  blank: ['\t', ' '],
  punct: [...span('!', '/'), ...span(':', '@'), ...span('[', '`'), ...span('{', '~')],
};

const unescape = (char: string): string =>
  char.length > 1 && char.startsWith('\\') ? (ESCAPES[char.slice(1)] ?? char.slice(1)) : char;

/** `a-f[:digit:]\n` as single characters, in the order they are written. */
export function expandSet(text: string): string[] {
  const parts = text.matchAll(/\[:(\w+):\]|(\\.|.)(?:-(\\.|[^\\]))?/gsu);
  return [...parts].flatMap(([, name, from, to]) => {
    if (name === undefined) {
      return to === undefined ? [unescape(from!)] : span(unescape(from!), unescape(to));
    }
    const known = Object.hasOwn(CLASSES, name) ? CLASSES[name] : undefined;
    if (known) return known;
    throw new UsageError(`there is no [:${name}:], only ${Object.keys(CLASSES).join(', ')}`);
  });
}

export default defineCommand({
  name: 'tr',
  summary: 'replace characters by other characters',
  since: '0.2.0',
  description:
    'Reads standard input. Every character of the first set becomes the one at the same place in the second set. When the second set is too short, its last character is used again. Sets may contain ranges such as a-z, classes such as [:upper:], and \\n, \\t, \\r and \\\\.',
  literal: true,
  args: [
    { name: 'set', summary: 'the characters to look for' },
    { name: 'replacement', optional: true, summary: 'what they become' },
  ],
  flags: {
    delete: { short: 'd', summary: 'delete the characters instead' },
    squeeze: { short: 's', summary: 'print only one when the same one comes several times' },
    complement: { short: 'c', summary: 'use all characters that are not in the first set' },
  },
  examples: [
    { command: 'echo meow | tr a-z A-Z', note: 'louder' },
    { command: 'cat /etc/passwd | tr : "\\t"', note: 'tabs instead of colons' },
    { command: 'echo "too    much" | tr -s " "', note: 'only one space' },
    { command: 'echo "call 555-0199" | tr -cd 0-9', note: 'nothing but digits' },
  ],
  macan: 'I turned an o into a g once. Now you have a dog. Never again.',
  seeAlso: ['cut', 'rev'],
  async run({ args, flags, stdin, stdout }) {
    const from = expandSet(args[0]!);
    const to = args[1] === undefined ? undefined : expandSet(args[1]);
    if (from.length === 0) throw new UsageError('the first set is empty');
    if (to?.length === 0) throw new UsageError('the second set is empty. Use --delete to delete');
    if (to && flags.delete && !flags.squeeze) {
      throw new UsageError('--delete only needs one set');
    }
    if (!to && !flags.delete && !flags.squeeze) throw new UsageError('replace them by what?');

    const listed = new Set(from);
    const isMeant = (char: string) => listed.has(char) !== flags.complement;
    const last = to?.at(-1) ?? '';
    const partners = new Map(from.map((char, i) => [char, to?.[i] ?? last]));
    const replace = to && !flags.delete ? (char: string) => partners.get(char) ?? last : undefined;
    const squeezed = to ? new Set(to) : undefined;

    let previous = '';
    for (let chunk = await stdin.read(); chunk !== null; chunk = await stdin.read()) {
      let out = '';
      for (const char of chunk) {
        const meant = isMeant(char);
        if (meant && flags.delete) continue;
        const next = meant && replace ? replace(char) : char;
        const once = flags.squeeze && (squeezed ? squeezed.has(next) : meant);
        if (once && next === previous) continue;
        out += next;
        previous = next;
      }
      stdout.write(out);
      await stdout.drain();
    }
  },
});
