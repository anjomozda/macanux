import { sources, splitLines } from '../_files.ts';
import { readLines } from '../../terminal/streams.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'head',
  summary: 'print the first lines',
  since: '0.1.0',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    lines: {
      short: 'n',
      type: 'number',
      value: 'count',
      default: 10,
      digits: true,
      summary: 'how many lines',
    },
  },
  examples: [
    { command: 'head -3 welcome.txt', note: 'the first three lines' },
    { command: 'ls -S | head -1', note: 'only the first result' },
  ],
  macan: 'The head is for scratching. Here. Yes. There.',
  seeAlso: ['tail', 'cat', 'less'],
  async run(context) {
    const { args, flags, stdin, print, style } = context;
    if (args.length === 0) {
      let left = flags.lines;
      // Stops reading as soon as it has enough, so an endless source can be cut off.
      if (left > 0) {
        for await (const line of readLines(stdin)) {
          print(line);
          if (--left === 0) break;
        }
      }
      return;
    }
    let first = true;
    for await (const { name, text } of sources(context)) {
      if (args.length > 1) print(`${first ? '' : '\n'}${style.muted(`==> ${name} <==`)}`);
      first = false;
      for (const line of splitLines(text).slice(0, flags.lines)) print(line);
    }
  },
});
