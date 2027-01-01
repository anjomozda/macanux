import { FONTS, fontWidth, writeFont, type Font } from '../../fonts/index.ts';
import { UsageError } from '../../terminal/errors.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';
import { breakLarge } from './banner.ts';

const NAMES = [...FONTS.keys()];
const MAX_WIDTH = 1000;

/** The widest single letter, which every line has to have room for. */
const narrowest = (font: Font): number =>
  Math.max(...[...font.glyphs.keys()].map((char) => fontWidth(font, char)));

export default defineCommand({
  name: 'figlet',
  summary: 'large letters, in more than one style',
  since: '0.2.0',
  description:
    'Like banner, with a choice of fonts: slim, tall and slanted. It breaks between words to stay within the width of the screen, or the one you give it. Without a text it reads lines from standard input.',
  args: [{ name: 'text', optional: true, many: true }],
  flags: {
    font: {
      short: 'f',
      type: 'string',
      value: 'name',
      default: 'slim',
      choices: NAMES,
      summary: 'which letters',
    },
    list: { short: 'l', summary: 'show a sample of every font' },
    center: { short: 'c', summary: 'put every line in the middle' },
    width: { short: 'w', type: 'number', value: 'columns', summary: 'how wide a line may be' },
  },
  examples: [
    { command: 'figlet meow', note: 'slim letters' },
    { command: 'figlet -f slanted nap', note: 'in a hurry, lying down' },
    { command: 'figlet -c -f tall 9', note: 'tall, in the middle' },
    { command: 'figlet --list', note: 'what there is' },
  ],
  macan: 'The tall one is my size.',
  seeAlso: ['banner', 'cowsay'],
  async run(context) {
    const { args, flags, print, style, columns } = context;
    if (flags.list) {
      for (const [name, font] of FONTS) {
        print(style.bright(name));
        for (const row of writeFont(font, 'Meow')) print(style.green(row));
      }
      return;
    }
    const font = FONTS.get(flags.font)!;
    const width = flags.width ?? columns;
    const least = narrowest(font);
    if (flags.width !== undefined) {
      if (!Number.isInteger(width) || width < least || width > MAX_WIDTH) {
        throw new UsageError(`--width is between ${least} and ${MAX_WIDTH} for ${flags.font}`);
      }
    }

    const lines = args.length > 0 ? [args.join(' ')] : [];
    if (args.length === 0) for await (const line of inputLines(context)) lines.push(line);

    let first = true;
    for (const line of lines) {
      for (const part of breakLarge(line, width, (text) => fontWidth(font, text))) {
        if (!first) print();
        first = false;
        const rows = writeFont(font, part);
        // The whole block moves as one, so that the letters keep their shape.
        const space = width - Math.max(...rows.map((row) => row.length));
        const margin = ' '.repeat(flags.center ? Math.max(0, Math.floor(space / 2)) : 0);
        for (const row of rows) print(row && margin + style.green(row));
      }
    }
  },
});
