import { parseWhole } from '../../core/radix.ts';
import { UsageError } from '../../terminal/errors.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const PREFIXES: Record<number, string> = { 2: '0b', 8: '0o', 16: '0x' };

/** A whole number written in any base from 2 to 36. */
function parseIn(text: string, base: number): bigint | undefined {
  const prefix = PREFIXES[base];
  const lower = text.toLowerCase();
  const digits = prefix && lower.startsWith(prefix) ? lower.slice(prefix.length) : lower;
  if (digits === '') return undefined;
  let value = 0n;
  for (const sign of digits) {
    const digit = DIGITS.indexOf(sign);
    if (digit < 0 || digit >= base) return undefined;
    value = value * BigInt(base) + BigInt(digit);
  }
  return value;
}

export default defineCommand({
  name: 'decimal',
  summary: 'bring numbers back to earth',
  since: '0.2.0',
  description:
    'Turns numbers into decimal ones. They can be written as 0b101010, 0o52 or 0x2a, or in any base from 2 to 36 with --base. On a screen it also shows them in binary, octal and hexadecimal, in a pipe only the decimal number. Without a value it works on every line of standard input.',
  args: [{ name: 'number', optional: true, many: true }],
  flags: {
    base: { short: 'b', type: 'number', value: '2-36', summary: 'the base the numbers are in' },
  },
  examples: [
    { command: 'decimal 0xff', note: '255' },
    { command: 'decimal 0b1010', note: '10' },
    { command: 'decimal --base 7 666', note: '342' },
  ],
  macan: 'You have ten fingers. It shows.',
  seeAlso: ['binary', 'hex', 'calc'],
  async run(context) {
    const { args, flags, print, complain, style, stdout } = context;
    const { base } = flags;
    if (base !== undefined && (!Number.isInteger(base) || base < 2 || base > 36)) {
      throw new UsageError('--base goes from 2 to 36');
    }

    let shown = 0;
    const show = (text: string) => {
      const value = base === undefined ? parseWhole(text) : parseIn(text, base);
      if (value === undefined) {
        const where = base === undefined ? 'a whole number' : `a number in base ${base}`;
        complain(`"${text}" is not ${where}`);
        return;
      }
      if (!stdout.isTTY) {
        print(String(value));
        return;
      }
      if (shown++ > 0) print();
      for (const [label, radix] of [
        ['decimal', 10],
        ['hex', 16],
        ['octal', 8],
        ['binary', 2],
      ] as const) {
        const digits = value.toString(radix);
        print(`${style.muted(label.padEnd(8))}${radix === 10 ? style.bright(digits) : digits}`);
      }
    };

    if (args.length > 0) args.forEach(show);
    else {
      for await (const line of inputLines(context, [])) {
        if (line.trim() !== '') show(line.trim());
        await stdout.drain();
      }
    }
  },
});
