import { UsageError } from '../../terminal/errors.ts';
import { pad, table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

/** The first 32, by their short name. */
const CONTROL = [
  ['NUL', 'null'],
  ['SOH', 'start of heading'],
  ['STX', 'start of text'],
  ['ETX', 'end of text'],
  ['EOT', 'end of transmission'],
  ['ENQ', 'enquiry'],
  ['ACK', 'acknowledge'],
  ['BEL', 'bell'],
  ['BS', 'backspace'],
  ['HT', 'tab'],
  ['LF', 'line feed'],
  ['VT', 'vertical tab'],
  ['FF', 'form feed'],
  ['CR', 'carriage return'],
  ['SO', 'shift out'],
  ['SI', 'shift in'],
  ['DLE', 'data link escape'],
  ['DC1', 'device control 1'],
  ['DC2', 'device control 2'],
  ['DC3', 'device control 3'],
  ['DC4', 'device control 4'],
  ['NAK', 'negative acknowledge'],
  ['SYN', 'synchronous idle'],
  ['ETB', 'end of transmission block'],
  ['CAN', 'cancel'],
  ['EM', 'end of medium'],
  ['SUB', 'substitute'],
  ['ESC', 'escape'],
  ['FS', 'file separator'],
  ['GS', 'group separator'],
  ['RS', 'record separator'],
  ['US', 'unit separator'],
] as const;

const SIGNS: Readonly<Record<string, string>> = {
  '!': 'exclamation mark',
  '"': 'quotation mark',
  '#': 'number sign',
  $: 'dollar sign',
  '%': 'percent sign',
  '&': 'ampersand',
  "'": 'apostrophe',
  '(': 'left parenthesis',
  ')': 'right parenthesis',
  '*': 'asterisk',
  '+': 'plus sign',
  ',': 'comma',
  '-': 'hyphen',
  '.': 'full stop',
  '/': 'slash',
  ':': 'colon',
  ';': 'semicolon',
  '<': 'less-than sign',
  '=': 'equals sign',
  '>': 'greater-than sign',
  '?': 'question mark',
  '@': 'at sign',
  '[': 'left square bracket',
  '\\': 'backslash',
  ']': 'right square bracket',
  '^': 'caret',
  _: 'underscore',
  '`': 'backtick',
  '{': 'left curly bracket',
  '|': 'vertical bar',
  '}': 'right curly bracket',
  '~': 'tilde',
};

const LAST = 0x10ffff;
const hex = (code: number, digits = 2): string => code.toString(16).padStart(digits, '0');

/** What stands for a character on the screen. */
function shown(code: number): string {
  if (code < 32) return CONTROL[code]![0];
  if (code === 32) return 'SP';
  if (code === 127) return 'DEL';
  const char = String.fromCodePoint(code);
  return /[\p{C}\p{Z}\p{M}]/u.test(char) ? '?' : char;
}

function meaning(code: number): string {
  if (code < 32) return `${CONTROL[code]![1]}, Ctrl+${String.fromCharCode(code + 64)}`;
  if (code === 32) return 'space';
  if (code === 127) return 'delete';
  const char = String.fromCodePoint(code);
  if (code > 127) {
    const bytes = [...new TextEncoder().encode(char)].map((byte) => hex(byte));
    return `not in ASCII, ${bytes.join(' ')} in UTF-8`;
  }
  if (/\d/.test(char)) return 'digit';
  return SIGNS[char] ?? (/[A-Z]/.test(char) ? 'capital letter' : 'small letter');
}

/** Every name that somebody could type, in small letters. */
const NAMES = new Map<string, number>([
  ...CONTROL.flatMap((names, code) => names.map((name) => [name.toLowerCase(), code] as const)),
  ['sp', 32],
  ['space', 32],
  ['del', 127],
  ['delete', 127],
  ...Object.entries(SIGNS).map(([char, name]) => [name, char.charCodeAt(0)] as const),
]);

/** The characters that a question is about. One digit can be a character and a number. */
function codesOf(question: string): number[] {
  if (question === '') throw new UsageError('which character?');
  const [, digits] = /^(?:0x|u\+)([\da-f]+)$/i.exec(question) ?? [];
  const number = digits === undefined ? Number(question) : parseInt(digits, 16);
  if (digits !== undefined || /^\d+$/.test(question)) {
    if (number > LAST) throw new UsageError(`"${question}" is too much. Unicode ends at U+10FFFF`);
    if (number >= 0xd800 && number <= 0xdfff) {
      throw new UsageError(`"${question}" is only one half of a character`);
    }
    return question.length === 1 ? [question.charCodeAt(0), number] : [number];
  }
  const named = NAMES.get(question.toLowerCase());
  if (named !== undefined) return [named];
  return [...question].map((char) => char.codePointAt(0)!);
}

export default defineCommand({
  name: 'ascii',
  summary: 'the table everybody forgets',
  since: '0.2.0',
  description:
    'Prints the 128 characters of ASCII with their numbers. With a character it says what it is, with a number it finds the character. Numbers can be decimal, or hexadecimal like 0x41 and U+0041. Names work as well: esc, tilde, "question mark".',
  args: [
    { name: 'character', optional: true, many: true, summary: 'a character, a number or a name' },
  ],
  literal: true,
  passthrough: true,
  examples: [
    { command: 'ascii', note: 'all of them' },
    { command: 'ascii A', note: 'one character' },
    { command: 'ascii 65', note: 'the character with this number' },
    { command: 'ascii 0x1b tilde', note: 'several at once' },
  ],
  macan: 'Number 7 is a bell. Do not put it on me.',
  seeAlso: ['urlencode', 'base64'],
  run({ args, print, style, columns, tty }) {
    if (args.length > 0) {
      const rows = args
        .flatMap(codesOf)
        .map((code) => [
          style.bright(shown(code)),
          String(code),
          code > 127 ? `U+${hex(code, 4).toUpperCase()}` : `0x${hex(code)}`,
          style.muted(meaning(code)),
        ]);
      const align = ['left', 'right'] as const;
      for (const line of table(rows, { align, width: tty?.columns })) print(line);
      return;
    }

    const layout = (count: number) => {
      const height = 128 / count;
      const cells = Array.from({ length: 128 }, (_, code) => {
        const last = code - (code % height) + height - 1;
        return `${pad(String(code), String(last).length, 'right')} ${hex(code)} ${shown(code)}`;
      });
      const rows = Array.from({ length: height }, (_, row) =>
        cells.filter((_, code) => code % height === row),
      );
      return { rows, lines: table(rows) };
    };
    const fitting = [8, 4, 2]
      .map(layout)
      .find(({ lines }) => lines.every((line) => line.length <= columns));
    print(style.muted('decimal, hexadecimal, character'));
    const paint = (cell: string) =>
      cell.replace(/^( *\d+) (..) (.+)$/, (_, decimal: string, code: string, name: string) =>
        [decimal, style.muted(code), style.bright(name)].join(' '),
      );
    for (const line of table((fitting ?? layout(1)).rows.map((row) => row.map(paint)))) {
      print(line);
    }
  },
});
