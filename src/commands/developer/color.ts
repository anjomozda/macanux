import { parseColor } from '../../core/color.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';
import { showColour } from './_colour.ts';

export default defineCommand({
  name: 'color',
  summary: 'show a colour in every notation',
  since: '0.2.0',
  description:
    'Reads #39f, rgb(), hsl(), oklch() and the names of CSS, and prints the colour as hex, rgb, hsl and oklch. It also gives the luminance, the contrast against black and white, and says whether text in this colour can be read on the current theme. Put quotes around # and brackets.',
  args: [{ name: 'color', many: true }],
  examples: [
    { command: 'color "#39ff14"', note: 'the green of the house' },
    { command: 'color rebeccapurple', note: 'a name of CSS' },
    { command: 'color "hsl(30, 100%, 50%)"', note: 'from another notation' },
  ],
  macan: 'I only care whether it moves.',
  seeAlso: ['rgb', 'theme'],
  run(context) {
    const text = context.args.join(' ');
    const parsed = parseColor(text);
    if (!parsed) throw new UsageError(`"${text}" is not a colour I know`);
    showColour(context, parsed.color, parsed.clipped);
  },
});
