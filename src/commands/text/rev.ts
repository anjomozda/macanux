import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

const letters = new Intl.Segmenter('en', { granularity: 'grapheme' });

export default defineCommand({
  name: 'rev',
  summary: 'turn every line around',
  since: '0.2.0',
  description:
    'Prints the characters of every line from the last to the first. The lines keep their order. Letters with accents and symbols made of several parts stay in one piece.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  examples: [
    { command: 'echo nacam | rev', note: 'there he is' },
    { command: 'rev /etc/motd', note: 'the message of yesterday' },
  ],
  macan: '.woeM',
  seeAlso: ['sort'],
  async run(context) {
    for await (const line of inputLines(context)) {
      const parts = Array.from(letters.segment(line), ({ segment }) => segment);
      context.print(parts.reverse().join(''));
    }
  },
});
