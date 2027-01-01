import { toBlocks } from '../../mascot/blocks.ts';
import { widthOf, writeLarge } from '../../mascot/letters.ts';
import type { Pixels } from '../../mascot/sprites.ts';
import type { Style } from '../../terminal/ansi.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

/** Breaks a text so that no line is wider than `width`, as `measure` counts it. */
export function breakLarge(text: string, width: number, measure = widthOf): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (measure(longer) <= width) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const char of word) {
      if (line && measure(line + char) > width) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  return line || lines.length === 0 ? [...lines, line] : lines;
}

/** One pixel is two characters wide, which makes it a square. */
const toSquares = (pixels: Pixels, style: Style): string[] =>
  pixels.map((row) =>
    row
      .replace(/\.+$/, '')
      .replace(/o+|\.+/g, (run) =>
        run.startsWith('o') ? style.green('██'.repeat(run.length)) : '  '.repeat(run.length),
      ),
  );

export default defineCommand({
  name: 'banner',
  summary: 'write in very large letters',
  since: '0.2.0',
  description:
    'Prints a text so large that you can read it from the sofa. It breaks between words, and takes smaller letters when a word does not fit on the screen. Without a text it reads lines from standard input.',
  args: [{ name: 'text', optional: true, many: true }],
  flags: { small: { short: 's', summary: 'half as large, with the pixels of the logo' } },
  examples: [
    { command: 'banner meow', note: 'loud' },
    { command: 'banner --small "nine lives"', note: 'not so loud' },
    { command: 'hostname | banner', note: 'from a pipe' },
  ],
  macan: 'Write my name. Larger.',
  seeAlso: ['cowsay', 'neofetch'],
  async run(context) {
    const { args, flags, print, style, columns } = context;
    const lines = args.length > 0 ? [args.join(' ')] : [];
    if (args.length === 0) for await (const line of inputLines(context)) lines.push(line);

    let first = true;
    for (const line of lines) {
      const half = Math.floor(columns / 2);
      const small = flags.small || line.split(/\s+/).some((word) => widthOf(word) > half);
      for (const part of breakLarge(line, small ? columns : half)) {
        if (!first) print();
        first = false;
        const pixels = writeLarge(part);
        const rows = small
          ? toBlocks(pixels, style, { o: 'green' }).map((row) => row.trimEnd())
          : toSquares(pixels, style);
        for (const row of rows) print(row);
      }
    }
  },
});
