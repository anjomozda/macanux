import { sources, splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'tac',
  summary: 'print lines from the last to the first',
  since: '0.2.0',
  description:
    'The opposite of cat, which starts at the end. With several files, each of them is turned around on its own.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  examples: [
    { command: 'tac /var/log/cat.log', note: 'the newest entry first' },
    { command: 'ls ~ | tac', note: 'whatever a pipe brings' },
  ],
  macan: 'That is me, walking backwards. I do it when I am scared of cucumbers.',
  seeAlso: ['cat', 'tail', 'sort'],
  async run(context) {
    for await (const { text } of sources(context)) {
      for (const line of splitLines(text).reverse()) context.print(line);
    }
  },
});
