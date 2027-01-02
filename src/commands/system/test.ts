import { FsError } from '../../filesystem/errors.ts';
import type { Stat } from '../../filesystem/vfs.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

type Lookup = (file: string) => { stat: Stat; may: (bit: number) => boolean } | undefined;

const READ = 4;
const WRITE = 2;
const EXECUTE = 1;

const FILES: Record<string, (found: NonNullable<ReturnType<Lookup>>) => boolean> = {
  '-e': () => true,
  '-f': ({ stat }) => stat.kind === 'file' && !stat.device,
  '-d': ({ stat }) => stat.kind === 'dir',
  '-s': ({ stat }) => stat.size > 0,
  '-r': ({ may }) => may(READ),
  '-w': ({ may }) => may(WRITE),
  '-x': ({ may }) => may(EXECUTE),
};

const number = (operator: string, text: string): bigint => {
  if (!/^\s*[+-]?\d+\s*$/.test(text)) {
    throw new UsageError(`${operator} needs whole numbers, not "${text}"`);
  }
  return BigInt(text.trim());
};

const numbers =
  (operator: string, holds: (a: bigint, b: bigint) => boolean) => (a: string, b: string) =>
    holds(number(operator, a), number(operator, b));

const BETWEEN: Record<string, (a: string, b: string) => boolean> = {
  '=': (a, b) => a === b,
  '!=': (a, b) => a !== b,
  '-eq': numbers('-eq', (a, b) => a === b),
  '-ne': numbers('-ne', (a, b) => a !== b),
  '-lt': numbers('-lt', (a, b) => a < b),
  '-le': numbers('-le', (a, b) => a <= b),
  '-gt': numbers('-gt', (a, b) => a > b),
  '-ge': numbers('-ge', (a, b) => a >= b),
};

/** Reads a question from left to right. `-a` binds closer than `-o`, `!` closer than both. */
function evaluate(words: readonly string[], lookup: Lookup): boolean {
  let at = 0;
  const peek = (ahead = 0): string | undefined => words[at + ahead];
  const between = () =>
    peek(2) !== undefined && Object.hasOwn(BETWEEN, peek(1)!) ? BETWEEN[peek(1)!] : undefined;

  const primary = (): boolean => {
    const first = peek();
    if (first === undefined) throw new UsageError(`something is missing after "${words[at - 1]}"`);
    const compare = between();
    if (compare) {
      const result = compare(first, peek(2)!);
      at += 3;
      return result;
    }
    const second = peek(1);
    if (second !== undefined) {
      if (first === '-z' || first === '-n') {
        at += 2;
        return (second === '') === (first === '-z');
      }
      if (Object.hasOwn(FILES, first)) {
        at += 2;
        const found = lookup(second);
        return found !== undefined && FILES[first]!(found);
      }
    }
    // A word by itself is true when there is something in it.
    at += 1;
    return first !== '';
  };

  const not = (): boolean => {
    if (peek() !== '!' || peek(1) === undefined || between()) return primary();
    at += 1;
    return !not();
  };

  const chain =
    (operator: string, next: () => boolean, join: (a: boolean, b: boolean) => boolean) => () => {
      let result = next();
      while (peek() === operator) {
        at += 1;
        // The right side is read even when the answer is known, so that mistakes are found.
        const right = next();
        result = join(result, right);
      }
      return result;
    };
  const or = chain(
    '-o',
    chain('-a', not, (a, b) => a && b),
    (a, b) => a || b,
  );

  if (words.length === 0) return false;
  const result = or();
  if (at < words.length) throw new UsageError(`did not expect "${peek()}"`);
  return result;
}

export default defineCommand({
  name: 'test',
  summary: 'answer a question with yes or no',
  since: '0.2.0',
  aliases: ['['],
  description: [
    'Prints nothing. The exit status is the answer: 0 for yes, 1 for no, 2 for a question that makes no sense. Use it with && and ||. Written as [ it needs a ] at the end.',
    '',
    'Files: -e exists, -f file, -d directory, -s not empty, -r may be read, -w written, -x run',
    'Text: a = b, a != b, -z empty, -n not empty',
    'Numbers: -eq, -ne, -lt, -le, -gt, -ge',
    'Together: ! not, -a and, -o or',
  ].join('\n'),
  passthrough: true,
  args: [{ name: 'expression', optional: true, many: true, complete: 'path' }],
  examples: [
    { command: 'test -f welcome.txt && cat welcome.txt', note: 'only if it is there' },
    { command: '[ -d ~/Projects ] && echo yes', note: 'the same with brackets' },
    { command: 'test 2 -gt 10 || echo no', note: 'numbers are numbers' },
    { command: '[ ! -e nothing -a "$USER" != root ]', note: 'two at once' },
  ],
  macan: 'Is there food. That is the only test. It is failing.',
  seeAlso: ['true', 'false'],
  run({ name, args, fs, path }) {
    const words = [...args];
    if (name === '[' && words.pop() !== ']') throw new UsageError('missing "]" at the end');

    const lookup: Lookup = (file) => {
      if (file === '') return undefined;
      let stat: Stat;
      try {
        stat = fs.stat(path(file));
      } catch (error) {
        if (error instanceof FsError) return undefined;
        throw error;
      }
      const may = (bit: number): boolean => {
        // The administrator may do anything, but only runs what somebody made runnable.
        if (fs.actor === 'root') {
          return bit !== EXECUTE || stat.kind === 'dir' || (stat.mode & 0o111) !== 0;
        }
        return ((stat.owner === fs.actor ? stat.mode >> 6 : stat.mode) & bit) !== 0;
      };
      return { stat, may };
    };

    return evaluate(words, lookup) ? 0 : 1;
  },
});
