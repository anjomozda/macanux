import { UsageError } from '../../terminal/errors.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'nl',
  summary: 'put a number in front of every line',
  since: '0.2.0',
  description:
    'Numbers the lines of files or of standard input. Empty lines stay empty and do not count, unless you ask for it. With several files it goes on counting.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    all: { short: 'a', summary: 'count the empty lines too' },
    start: { short: 'v', type: 'number', value: 'number', default: 1, summary: 'the first number' },
    width: {
      short: 'w',
      type: 'number',
      value: 'columns',
      default: 6,
      summary: 'how much room the numbers get',
    },
  },
  examples: [
    { command: 'nl welcome.txt', note: 'the lines that say something' },
    { command: 'ls / | nl -w 2', note: 'count anything' },
    { command: 'nl -a -v 100 ~/.bashrc', note: 'every line, starting at 100' },
  ],
  macan: 'One of these lines is mine. I will not say which.',
  seeAlso: ['cat', 'wc'],
  async run(context) {
    const { flags, print, style } = context;
    const { all, start, width } = flags;
    if (!Number.isInteger(start)) throw new UsageError('--start needs a whole number');
    if (!Number.isInteger(width) || width < 1 || width > 40) {
      throw new UsageError('--width is between 1 and 40');
    }
    let number = start;
    for await (const line of inputLines(context)) {
      if (line === '' && !all) print();
      else print(`${style.muted(String(number++).padStart(width))}  ${line}`.trimEnd());
    }
  },
});
