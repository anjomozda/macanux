import { UsageError } from '../../terminal/errors.ts';
import { sources, splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

const isSorted = (lines: readonly string[]): boolean =>
  lines.every((line, i) => i === 0 || lines[i - 1]! <= line);

export default defineCommand({
  name: 'comm',
  summary: 'compare two sorted lists',
  since: '0.2.0',
  description:
    'Prints three columns: lines that are only in the first file, only in the second one, and in both. Both files have to be sorted, as sort does it. A - stands for standard input.',
  args: [
    { name: 'first', complete: 'path' },
    { name: 'second', complete: 'path' },
  ],
  flags: {
    'hide-first': { short: '1', summary: 'leave out what is only in the first' },
    'hide-second': { short: '2', summary: 'leave out what is only in the second' },
    'hide-both': { short: '3', summary: 'leave out what is in both' },
  },
  examples: [
    { command: "printf 'ant\\ncat\\n' > a; seq 2 | comm - a", note: 'three columns' },
    { command: 'ls /bin > b; echo ls | comm -12 - b', note: 'only what is in both' },
  ],
  macan: 'Yours, mine, and ours. The last column is also mine.',
  seeAlso: ['sort', 'uniq', 'diff'],
  async run(context) {
    const { args, flags, print, complain, stdout } = context;
    if (args[0] === '-' && args[1] === '-') {
      throw new UsageError('only one of the files can be standard input');
    }
    const files: string[][] = [];
    for (const name of args) {
      for await (const { text } of sources(context, [name])) {
        const lines = splitLines(text);
        if (!isSorted(lines)) complain(`${name} is not sorted`);
        files.push(lines);
      }
    }
    if (files.length < 2) return 1;

    const hidden = [flags['hide-first'], flags['hide-second'], flags['hide-both']];
    const show = (column: number, line: string) => {
      if (hidden[column]) return;
      // A column that is left out does not leave its tab behind.
      print('\t'.repeat(hidden.slice(0, column).filter((hide) => !hide).length) + line);
    };

    const [first, second] = files as [string[], string[]];
    let i = 0;
    let j = 0;
    let printed = 0;
    while (i < first.length || j < second.length) {
      const a = first[i];
      const b = second[j];
      if (b === undefined || (a !== undefined && a < b)) {
        show(0, a!);
        i++;
      } else if (a === undefined || b < a) {
        show(1, b);
        j++;
      } else {
        show(2, a);
        i++;
        j++;
      }
      if (++printed % 1000 === 0) await stdout.drain();
    }
    return isSorted(first) && isSorted(second) ? 0 : 1;
  },
});
