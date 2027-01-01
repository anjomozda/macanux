import { parseWhole } from '../../core/radix.ts';
import type { Style } from '../../terminal/ansi.ts';
import { UsageError } from '../../terminal/errors.ts';
import { readAll } from '../../terminal/streams.ts';
import { attempt, byteSources, textOf } from '../_files.ts';
import { defineCommand } from '../types.ts';

interface Layout {
  /** Bytes in a row, always an even number. */
  bytes: number;
  /** Digits of the offset. */
  offset: number;
}

/** Offset, colon, pairs of bytes, two spaces, and the readable characters. */
const widthOf = ({ bytes, offset }: Layout): number => offset + 2 + bytes * 2.5 - 1 + 2 + bytes;

const WIDE: Layout = { bytes: 16, offset: 8 };

const hexOf = (value: number, digits: number): string => value.toString(16).padStart(digits, '0');

/** One row of a dump. What is boring is dim, so that the rest can be found. */
function row(data: Uint8Array, at: number, { bytes, offset }: Layout, style: Style): string {
  let digits = '';
  let signs = '';
  for (const [index, byte] of data.entries()) {
    if (index > 0 && index % 2 === 0) digits += ' ';
    digits += byte === 0 ? style.muted('00') : hexOf(byte, 2);
    const readable = byte >= 0x20 && byte < 0x7f;
    signs += readable ? style.bright(String.fromCharCode(byte)) : style.muted('.');
  }
  const missing = bytes * 2.5 - 1 - (data.length * 2 + Math.ceil(data.length / 2) - 1);
  return `${style.muted(`${hexOf(at, offset)}:`)} ${digits}${' '.repeat(missing + 2)}${signs}`;
}

/** Only the digits, whether they were typed by hand or come from a dump. */
const digitsOf = (text: string): string =>
  text
    .split('\n')
    .map((line) => /^[\da-f]{4,}: ([\da-f ]*?) {2}/i.exec(line)?.[1] ?? line)
    .join('')
    .replace(/\s/g, '');

export default defineCommand({
  name: 'hex',
  summary: 'show the bytes behind everything',
  since: '0.2.0',
  description:
    'Prints a number in hexadecimal, or the bytes of a file: where they are, what they are, and which characters they would be. With --decode, hexadecimal digits become bytes again, also those of a whole dump. What starts with 0x is decoded as a number. For a file that is called 255, write ./255.',
  args: [{ name: 'file or number', optional: true, many: true, complete: 'path' }],
  flags: {
    decode: { short: 'd', summary: 'the way back' },
    length: { short: 'n', type: 'number', value: 'bytes', summary: 'stop after so many bytes' },
    skip: {
      short: 's',
      type: 'number',
      value: 'bytes',
      default: 0,
      summary: 'leave out the beginning',
    },
    output: {
      short: 'o',
      type: 'string',
      value: 'file',
      summary: 'write the decoded bytes into a file',
    },
  },
  examples: [
    { command: 'hex 255', note: 'ff' },
    { command: 'hex --length 64 welcome.txt', note: 'how a file begins' },
    { command: 'hex --decode 6d656f77', note: 'what does it say?' },
    { command: 'hex --decode 0xff', note: '255' },
  ],
  macan: 'Everything is numbers. Except me.',
  seeAlso: ['binary', 'ascii', 'base64', 'file'],
  async run(context) {
    const { args, flags, stdin, stdout, print, complain, fs, path, style, tty } = context;
    const { skip, output } = flags;
    const length = flags.length ?? Infinity;
    for (const [name, value] of [
      ['skip', skip],
      ['length', flags.length ?? 0],
    ] as const) {
      if (value < 0 || !Number.isInteger(value)) {
        throw new UsageError(`--${name} needs a whole number`);
      }
    }

    if (flags.decode) {
      if (args.length > 0 && args.every((arg) => /^0x[\da-f]+$/i.test(arg))) {
        for (const arg of args) print(String(BigInt(arg)));
        return;
      }
      const digits = digitsOf(args.length > 0 ? args.join('\n') : await readAll(stdin));
      if (/[^\da-f]/i.test(digits)) return void complain('this is not hexadecimal');
      if (digits.length % 2 !== 0) return void complain('there is half a byte too much');
      const data = Uint8Array.from(digits.match(/../g) ?? [], (byte) => parseInt(byte, 16));
      if (output !== undefined) {
        attempt(context, output, () => fs.writeFile(path(output), data));
        return;
      }
      const text = textOf(data);
      if (text === undefined) complain('this is not text. Give it a file with --output');
      else stdout.write(stdout.isTTY && text !== '' && !text.endsWith('\n') ? `${text}\n` : text);
      return;
    }

    const names = args.length > 0 ? args : ['-'];
    for (const [index, arg] of names.entries()) {
      const number = parseWhole(arg);
      if (number !== undefined) {
        print(number.toString(16));
        continue;
      }
      for await (const { data } of byteSources(context, [arg])) {
        if (names.length > 1) print(`${index > 0 ? '\n' : ''}${style.muted(`==> ${arg} <==`)}`);
        const end = Math.min(data.length, skip + length);
        const small = { bytes: 8, offset: Math.max(4, end.toString(16).length) };
        const layout = tty && tty.columns < widthOf(WIDE) ? small : WIDE;
        for (let at = skip, rows = 1; at < end; at += layout.bytes, rows++) {
          print(row(data.subarray(at, Math.min(end, at + layout.bytes)), at, layout, style));
          if (rows % 256 === 0) await stdout.drain();
        }
      }
    }
  },
});
