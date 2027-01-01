import { parseWhole } from '../../core/radix.ts';
import { inputLines, textOf } from '../_files.ts';
import { defineCommand } from '../types.ts';

/** Whole bytes, with a space between them. */
const group = (digits: string): string =>
  digits.padStart(Math.ceil(digits.length / 8) * 8, '0').replace(/.{8}(?=.)/g, '$& ');

const encode = (text: string): string =>
  [...new TextEncoder().encode(text)].map((byte) => group(byte.toString(2))).join(' ');

export default defineCommand({
  name: 'binary',
  summary: 'speak in ones and zeros',
  since: '0.2.0',
  description:
    'Turns numbers and text into binary, in groups of eight digits. Numbers can also be written as 0x2a or 0o52, and everything that is not a number is text. With --decode, binary becomes text again, or a number when it starts with 0b. Without a value it works on every line of standard input.',
  args: [{ name: 'value', optional: true, many: true, summary: 'numbers or a text' }],
  flags: { decode: { short: 'd', summary: 'the way back' } },
  examples: [
    { command: 'binary 42', note: '00101010' },
    { command: 'binary "hi"', note: '01101000 01101001' },
    { command: 'binary --decode 01101000 01101001', note: 'what does it say?' },
    { command: 'binary --decode 0b101010', note: 'which number is it?' },
  ],
  macan: 'There are two states: asleep and not yet asleep.',
  seeAlso: ['hex', 'ascii', 'base64'],
  async run(context) {
    const { args, flags, print, complain } = context;

    const write = (words: readonly string[]) => {
      const numbers = words.map(parseWhole);
      if (numbers.length > 0 && numbers.every((number) => number !== undefined)) {
        for (const number of numbers) print(group(number.toString(2)));
      } else print(encode(words.join(' ')));
    };

    const read = (words: readonly string[]) => {
      if (words.length > 0 && words.every((word) => /^0b[01]+$/i.test(word))) {
        for (const word of words) print(String(BigInt(word)));
        return;
      }
      const digits = words.join('').replace(/[\s_]/g, '');
      if (/[^01]/.test(digits)) {
        complain(`"${words.join(' ')}" is not binary`);
        return;
      }
      if (digits.length % 8 !== 0) {
        complain('these are not whole bytes. If it is a number, put 0b in front');
        return;
      }
      const bytes = (digits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2));
      const text = textOf(Uint8Array.from(bytes));
      if (text === undefined) complain('this is not text. If it is a number, put 0b in front');
      else print(text);
    };

    const work = flags.decode ? read : write;
    if (args.length > 0) work(args);
    else for await (const line of inputLines(context, [])) work([line]);
  },
});
