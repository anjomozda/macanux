import { UsageError } from '../../terminal/errors.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

/** Cuts a line into pieces that are at most `width` long. Together they are the same line. */
export function foldLine(line: string, width: number, atSpaces: boolean): string[] {
  const chars = [...line];
  const pieces: string[] = [];
  let start = 0;
  while (chars.length - start > width) {
    let end = start + width;
    if (atSpaces) {
      const space = chars.lastIndexOf(' ', end - 1);
      // The space stays at the end of the piece, so that nothing gets lost.
      if (space >= start) end = space + 1;
    }
    pieces.push(chars.slice(start, end).join(''));
    start = end;
  }
  return [...pieces, chars.slice(start).join('')];
}

export default defineCommand({
  name: 'fold',
  summary: 'break long lines',
  since: '0.2.0',
  description:
    'Wraps lines that are longer than 80 characters, or than --width. With --spaces it breaks behind a space where it can, and cuts a word only when it is longer than the whole line.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    width: {
      short: 'w',
      type: 'number',
      value: 'columns',
      default: 80,
      digits: true,
      summary: 'how long a line may be',
    },
    spaces: { short: 's', summary: 'do not cut words in half' },
  },
  examples: [
    { command: 'fortune | fold -s -w 30', note: 'for a narrow note' },
    { command: 'fold -20 welcome.txt', note: 'exactly 20 characters' },
  ],
  macan: 'I fold myself. Into any box.',
  seeAlso: ['cut', 'nl'],
  async run(context) {
    const { flags, print, stdout } = context;
    const { width, spaces } = flags;
    if (!Number.isInteger(width) || width < 1) throw new UsageError('--width starts at 1');
    let count = 0;
    for await (const line of inputLines(context)) {
      for (const piece of foldLine(line, width, spaces)) print(piece);
      if (++count % 500 === 0) await stdout.drain();
    }
  },
});
