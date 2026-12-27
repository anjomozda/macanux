import { randomInt, type Rng } from '../../core/random.ts';
import { UsageError } from '../../terminal/errors.ts';
import { readAll } from '../../terminal/streams.ts';
import { splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

const MAX_COUNT = 100_000;

const isWhole = (text: string): boolean =>
  /^[+-]?\d+$/.test(text) && Number.isSafeInteger(Number(text));

/**
 * `count` different positions below `size`. This is a shuffle that only remembers the cards it
 * has moved, so a deck of a million million cards is not a problem.
 */
export function drawPositions(rng: Rng, size: number, count: number): number[] {
  const moved = new Map<number, number>();
  return Array.from({ length: count }, (_, i) => {
    const drawn = randomInt(rng, i, size - 1);
    const card = moved.get(drawn) ?? drawn;
    moved.set(drawn, moved.get(i) ?? i);
    return card;
  });
}

export default defineCommand({
  name: 'random',
  summary: 'pick a number, or one of several things',
  since: '0.2.0',
  description:
    'One number is the highest one to pick, two are the lowest and the highest, and both can come up. Without any it goes from 1 to 100. Everything else is a list to choose from: words, or the lines that come through a pipe.',
  passthrough: true,
  args: [{ name: 'choice', optional: true, many: true, summary: 'one or two numbers, or words' }],
  flags: {
    count: { short: 'n', type: 'number', value: 'times', default: 1, summary: 'pick this often' },
    unique: { short: 'u', summary: 'never pick the same thing again' },
  },
  examples: [
    { command: 'random 1 6', note: 'a die' },
    { command: 'random tea coffee milk', note: 'a decision' },
    { command: 'ls | random', note: 'one of the lines' },
    { command: 'random 49 --count 6 --unique', note: 'the lottery' },
  ],
  macan: 'I pick the lap that is allergic to me.',
  seeAlso: ['dice', 'coinflip'],
  async run({ args, flags, stdin, stdout, system }) {
    const { count, unique } = flags;
    if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
      throw new UsageError(`--count is between 1 and ${MAX_COUNT.toLocaleString('en-US')}`);
    }

    let size = 100;
    let at = (index: number) => String(index + 1);
    const lines = args.length > 0 || stdin.isTTY ? [] : splitLines(await readAll(stdin));
    if (args.length > 0 && args.length < 3 && args.every(isWhole)) {
      const numbers = args.map(Number);
      const [low, high] = [numbers[1] === undefined ? 1 : numbers[0]!, numbers.at(-1)!];
      if (high < low) throw new UsageError(`there is nothing between ${low} and ${high}`);
      size = high - low + 1;
      at = (index) => String(low + index);
    } else if (args.length > 0 || lines.length > 0) {
      const all = args.length > 0 ? args : lines;
      const things = unique ? [...new Set(all)] : all;
      size = things.length;
      at = (index) => things[index]!;
    }
    if (unique && count > size) {
      throw new UsageError(`there are only ${size} different ones to pick from`);
    }

    const positions = unique
      ? drawPositions(system.rng, size, count)
      : Array.from({ length: count }, () => randomInt(system.rng, 0, size - 1));
    for (let i = 0; i < positions.length; i += 1000) {
      stdout.write(
        `${positions
          .slice(i, i + 1000)
          .map(at)
          .join('\n')}\n`,
      );
      if (i + 1000 < positions.length) await stdout.drain();
    }
  },
});
