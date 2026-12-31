import { mix, parseColor, toHex, type Rgb } from '../../core/color.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';
import { showColour } from './_colour.ts';

const STEPS = 5;
const MOST = 64;

function part(text: string): number {
  if (!/^[+-]?\d+$/.test(text)) throw new UsageError(`"${text}" is not a whole number`);
  const value = Number(text);
  if (value < 0 || value > 255) {
    throw new UsageError(`${text} is outside of 0 to 255, which is all a part of rgb can be`);
  }
  return value;
}

function read(text: string): Rgb {
  const parsed = parseColor(text);
  if (!parsed) throw new UsageError(`"${text}" is not a colour I know`);
  return parsed.color;
}

export default defineCommand({
  name: 'rgb',
  summary: 'mix light: red, green and blue',
  since: '0.2.0',
  description:
    'Takes the three parts of a colour, each from 0 to 255, and shows it like color does. With --mix it takes two colours, in any notation that color reads, and prints the steps from the first to the second, 5 unless you say otherwise. The steps are mixed so that they look even to the eye. Put quotes around # and brackets.',
  passthrough: true,
  args: [{ name: 'value', many: true, summary: 'red green blue, or two colours and a count' }],
  flags: {
    mix: { short: 'm', summary: 'print the steps between two colours' },
  },
  examples: [
    { command: 'rgb 57 255 20', note: 'the green of the house' },
    { command: 'rgb --mix "#000" "#39ff14" 5', note: 'out of the dark' },
    { command: 'rgb -m tomato gold 3', note: 'by name' },
  ],
  macan: 'All of it at once is white. I checked. I did not like it.',
  seeAlso: ['color', 'theme'],
  run(context) {
    const { flags, print, style } = context;
    const args = context.args[0] === '--' ? context.args.slice(1) : context.args;

    if (!flags.mix) {
      if (args.length !== 3) throw new UsageError('three numbers, please: red, green and blue');
      showColour(context, args.map((text) => part(text) / 255) as unknown as Rgb, false);
      return;
    }

    if (args.length < 2 || args.length > 3) {
      throw new UsageError('--mix needs two colours, and at most a number of steps');
    }
    const [from, to] = [read(args[0]!), read(args[1]!)];
    const text = args[2] ?? String(STEPS);
    const steps = Number(text);
    if (!/^\d+$/.test(text) || steps < 2 || steps > MOST) {
      throw new UsageError(`the number of steps is from 2 to ${MOST}, not "${text}"`);
    }

    for (let i = 0; i < steps; i++) {
      // The ends are exactly what was asked for.
      const color = i === 0 ? from : i === steps - 1 ? to : mix(from, to, i / (steps - 1));
      const hex = toHex(color);
      const rgb = `rgb(${color.map((value) => Math.round(value * 255)).join(', ')})`;
      const swatch = style.onRgb(hex, '        ');
      // A picture means nothing without the colours, so it stays out of pipes and files.
      const shown = style.onRgb(hex, ' ') === ' ' ? '' : `  ${swatch}`;
      print(`${hex}  ${shown ? rgb.padEnd(18) : rgb}${shown}`);
    }
  },
});
