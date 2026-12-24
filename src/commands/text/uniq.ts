import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'uniq',
  summary: 'drop lines that repeat the one before',
  since: '0.1.0',
  description: 'Only looks at neighbours, so sort the lines first to catch every repetition.',
  args: [{ name: 'file', optional: true, complete: 'path' }],
  flags: {
    count: { short: 'c', summary: 'show how often each line was there' },
    repeated: { short: 'd', summary: 'only lines that were there more than once' },
    unique: { short: 'u', summary: 'only lines that were there once' },
  },
  examples: [
    {
      command: 'sort -t , -k 3 Documents/groceries.csv | uniq -c',
      note: 'sort first, then count',
    },
  ],
  macan: 'There is only one of me.',
  seeAlso: ['sort', 'wc'],
  async run(context) {
    const { flags, print, style } = context;
    let previous: string | undefined;
    let count = 0;
    const flush = () => {
      if (previous === undefined) return;
      if (flags.repeated && count < 2) return;
      if (flags.unique && count > 1) return;
      print(flags.count ? `${style.muted(String(count).padStart(7))} ${previous}` : previous);
    };
    for await (const line of inputLines(context)) {
      if (line === previous) {
        count++;
        continue;
      }
      flush();
      previous = line;
      count = 1;
    }
    flush();
  },
});
