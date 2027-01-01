import { UsageError } from '../../terminal/errors.ts';
import { sources, splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';
import { drawPositions } from '../utilities/random.ts';

/** More lines than this do not come out in one go. */
const MAX_LINES = 100_000;

export default defineCommand({
  name: 'shuf',
  summary: 'shuffle lines',
  since: '0.2.0',
  description:
    'Prints lines in random order, each of them once. They come from a file, from standard input, from the arguments with --echo, or are the numbers of a range with --input-range.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    'head-count': { short: 'n', type: 'number', value: 'lines', summary: 'only this many' },
    echo: { short: 'e', summary: 'shuffle the arguments' },
    'input-range': {
      short: 'i',
      type: 'string',
      value: 'low-high',
      summary: 'shuffle these numbers',
    },
  },
  examples: [
    { command: 'shuf -e tea coffee milk', note: 'an order' },
    { command: 'shuf -i 1-49 -n 6', note: 'the lottery' },
    { command: 'seq 5 | shuf', note: 'from a pipe' },
  ],
  macan: 'I shuffled your papers. You are welcome.',
  seeAlso: ['random', 'sort'],
  async run(context) {
    const { args, flags, stdout, system } = context;
    const limit = flags['head-count'];
    const range = flags['input-range'];
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 0)) {
      throw new UsageError('--head-count is a whole number, 0 or more');
    }

    let size: number;
    let at: (index: number) => string;
    if (range !== undefined) {
      if (flags.echo || args.length > 0) {
        throw new UsageError('--input-range does not go with files or --echo');
      }
      const [, low, high] = /^(\d+)-(\d+)$/.exec(range) ?? [];
      const first = Number(low);
      size = Number(high) - first + 1;
      if (!Number.isSafeInteger(first) || !Number.isSafeInteger(size) || size < 1) {
        throw new UsageError(`"${range}" is not a range like 1-49`);
      }
      at = (index) => String(first + index);
    } else {
      let lines = args;
      if (!flags.echo) {
        if (args.length > 1) throw new UsageError('one file at a time');
        lines = [];
        let found = false;
        for await (const { text } of sources(context)) {
          lines = splitLines(text);
          found = true;
        }
        if (!found) return 1;
      }
      size = lines.length;
      at = (index) => lines[index]!;
    }

    const count = Math.min(size, limit ?? size);
    if (count > MAX_LINES) {
      throw new UsageError(
        `more than ${MAX_LINES.toLocaleString('en-US')} lines at once, take fewer with -n`,
      );
    }
    const positions = drawPositions(system.rng, size, count);
    for (let i = 0; i < positions.length; i++) {
      stdout.write(`${at(positions[i]!)}\n`);
      if (i % 1000 === 999) await stdout.drain();
    }
    return 0;
  },
});
