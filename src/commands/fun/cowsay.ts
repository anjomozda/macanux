import { wrap } from '../../core/text.ts';
import { toBlocks, trim } from '../../mascot/blocks.ts';
import { ANIMATIONS, type Pixels } from '../../mascot/sprites.ts';
import type { Style } from '../../terminal/ansi.ts';
import { pad, visibleWidth } from '../../terminal/layout.ts';
import { readAll } from '../../terminal/streams.ts';
import { defineCommand } from '../types.ts';

/** Drawn with the same pencils as Macan. See `sprites.ts` for the letters. */
const COW: Pixels = [
  '.w.........w..............',
  '.ww.......ww..............',
  '..ooooooooo...............',
  'oooXXXXXXXooo.............',
  'oXoXwXXXwXoXooooooooooo...',
  'oooXwXXXwXoooXXXXXXXXXXoo.',
  '..oXXXXXXXoXXXwwXXXXXXXXoo',
  '.oooooooooooXwwwwXXXwXXXoo',
  '.oXnXXXXXnXoXXwwXXXwwwXXoo',
  '.oXXXXXXXXXoXXXXXXXXwXXXon',
  '..ooooooooooXXXXXXXXXXXXo.',
  '......oXXXXXXXXXXXXXXXXXo.',
  '......oXXooooooXnnnnXoXXo.',
  '......oXXo....oonnnnooXXo.',
  '......oXXo...........oXXo.',
  '......oooo...........oooo.',
];

/** A box around some lines, with an opening for the tail. */
export function bubble(lines: readonly string[], style: Style): string[] {
  const width = Math.max(1, ...lines.map(visibleWidth));
  const { muted } = style;
  return [
    muted(`╭${'─'.repeat(width + 2)}╮`),
    ...lines.map((line) => `${muted('│')} ${pad(line, width)} ${muted('│')}`),
    muted(`╰─┬${'─'.repeat(width)}╯`),
  ];
}

export default defineCommand({
  name: 'cowsay',
  summary: 'let a cow say it, or the cat',
  since: '0.2.0',
  description:
    'Draws a speech bubble around a text and an animal below it. Without a text it says what comes through a pipe.',
  args: [{ name: 'text', optional: true, many: true }],
  flags: {
    cat: { short: 'c', summary: 'Macan says it. He may not agree' },
    think: { short: 't', summary: 'only think it' },
  },
  examples: [
    { command: 'cowsay hello, human', note: 'moo' },
    { command: 'cowsay --cat "Feed me."', note: 'a message from the administrator' },
    { command: 'fortune | cowsay --think', note: 'a wise cow' },
  ],
  macan: 'Another animal in my terminal. We will talk about this.',
  seeAlso: ['fortune', 'echo'],
  async run({ args, flags, stdin, print, style, columns }) {
    const text = args.length > 0 ? args.join(' ') : await readAll(stdin);
    const lines = wrap(text.trim().replaceAll('\t', '  '), Math.min(40, columns - 4));
    if (lines.join('') === '') lines.splice(0, lines.length, flags.cat ? '...' : 'Moo.');
    const animal = flags.cat ? trim(ANIMATIONS.sitting.frames[0]!) : COW;
    const tail = flags.think ? ['○', ' °'] : ['╲', ' ╲'];

    for (const line of bubble(lines, style)) print(line);
    for (const [row, line] of toBlocks(animal, style).entries()) {
      print(`  ${style.muted(pad(tail[row] ?? '', 4))}${line}`.trimEnd());
    }
  },
});
