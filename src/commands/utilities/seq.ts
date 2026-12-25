import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const read = (text: string): { value: number; decimals: number } => {
  const [match, decimals = ''] = /^[+-]?(?:\d+(?:\.(\d*))?|\.\d+)$/.exec(text) ?? [];
  if (match === undefined) throw new UsageError(`"${text}" is not a number`);
  return {
    value: Number(text),
    decimals: decimals.length || (/\.(\d+)$/.exec(text)?.[1] ?? '').length,
  };
};

export default defineCommand({
  name: 'seq',
  summary: 'count, forwards or backwards',
  since: '0.2.0',
  description:
    'Prints numbers from the first to the last, both included. With one number it counts from 1, with three the one in the middle is the step.',
  passthrough: true,
  args: [{ name: 'first step last', many: true, summary: 'one, two or three numbers' }],
  flags: {
    separator: {
      short: 's',
      type: 'string',
      value: 'text',
      summary: 'what stands between the numbers, instead of a new line',
    },
    'equal-width': { short: 'w', summary: 'fill up with zeros, so that all are equally long' },
  },
  examples: [
    { command: 'seq 5', note: 'from 1 to 5' },
    { command: 'seq 10 -2 0', note: 'down, two at a time' },
    { command: 'seq -w -s " " 8 12', note: '08 09 10 11 12' },
  ],
  macan: 'One, two, three, nap.',
  async run({ args, flags, stdout }) {
    if (args.length > 3) throw new UsageError('three numbers are enough: first, step and last');
    const numbers = args.map(read);
    const last = numbers.at(-1)!;
    const first = numbers.length > 1 ? numbers[0]! : { value: 1, decimals: 0 };
    const step = numbers.length > 2 ? numbers[1]! : { value: 1, decimals: 0 };
    if (step.value === 0) throw new UsageError('with a step of 0 this would never end');

    const decimals = Math.max(first.decimals, step.decimals);
    // Counting the steps, instead of adding them up, keeps rounding errors out.
    const count = Math.floor((last.value - first.value) / step.value + 1e-9) + 1;
    const at = (index: number) => (first.value + index * step.value).toFixed(decimals);
    const width = flags['equal-width'] ? Math.max(at(0).length, at(count - 1).length) : 0;
    const separator = flags.separator ?? '\n';
    const pad = (text: string) =>
      text.startsWith('-')
        ? `-${text.slice(1).padStart(width - 1, '0')}`
        : text.padStart(width, '0');

    let text = '';
    for (let i = 0; i < count; i++) {
      text += pad(at(i)) + (i < count - 1 ? separator : '\n');
      if (i % 1000 === 999) {
        stdout.write(text);
        text = '';
        await stdout.drain();
      }
    }
    if (text) stdout.write(text);
  },
});
