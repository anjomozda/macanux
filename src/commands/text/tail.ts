import { sources, splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'tail',
  summary: 'print the last lines',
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
    { command: 'tail -2 /var/log/cat.log', note: 'the end of a log' },
    { command: 'history | tail -5', note: 'the last five results' },
  ],
  macan: 'Do not.',
  seeAlso: ['head', 'cat'],
  async run(context) {
    const { args, flags, print, style } = context;
    let first = true;
    for await (const { name, text } of sources(context)) {
      if (args.length > 1) print(`${first ? '' : '\n'}${style.muted(`==> ${name} <==`)}`);
      first = false;
      const lines = splitLines(text);
      for (const line of lines.slice(Math.max(0, lines.length - flags.lines))) print(line);
    }
  },
});
