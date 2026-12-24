import { describe, expect, it } from 'vitest';
import { LETTER_HEIGHT, LETTERS, letterOf, widthOf } from '../../mascot/letters.ts';
import { stripAnsi } from '../../terminal/ansi.ts';
import { visibleWidth } from '../../terminal/layout.ts';
import { createMachine } from '../../testing/machine.ts';
import { breakLarge } from './banner.ts';

const machine = await createMachine();
const banner = async (options: string, columns = 80) =>
  stripAnsi((await machine.run(`banner ${options}`, { tty: { columns } })).out)
    .trimEnd()
    .split('\n');

describe('the letters', () => {
  it('are all equally high, and rectangular', () => {
    for (const [name, rows] of LETTERS) {
      expect(rows, name).toHaveLength(LETTER_HEIGHT);
      expect(new Set(rows.map((row) => row.length)).size, name).toBe(1);
      expect(rows.join(''), name).toMatch(name === ' ' ? /^\.+$/ : /^[o.]*o[o.]*$/);
      // An empty column at the side would make the gap to the next letter too large.
      if (name !== ' ') {
        expect(
          rows.some((row) => row.startsWith('o')) && rows.some((row) => row.endsWith('o')),
          name,
        ).toBe(true);
      }
    }
    expect(new Set([...LETTERS.values()].map((rows) => rows.join('/'))).size).toBe(LETTERS.size);
  });

  it('cover everything on a simple keyboard', () => {
    const box = letterOf('€');
    for (const char of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,!?:;-_\'"()/+=*#%&@$<>') {
      expect(letterOf(char), char).not.toBe(box);
    }
  });
});

describe('banner', () => {
  it('writes a word', async () => {
    expect(await banner('Hi')).toEqual([
      '██    ██  ██████',
      '██    ██    ██',
      '████████    ██',
      '██    ██    ██',
      '██    ██  ██████',
    ]);
    expect(await banner('-s Hi')).toEqual(['█  █ ▀█▀', '█▀▀█  █', '▀  ▀ ▀▀▀']);
  });

  it('puts a box where it has no letter', async () => {
    expect((await banner('€'))[1]).toBe('██    ██');
  });

  it('breaks between words, and fits on every screen', async () => {
    const width = widthOf('black cat');
    expect(breakLarge('black cat', width)).toEqual(['black cat']);
    expect(breakLarge('black cat', width - 1)).toEqual(['black', 'cat']);
    expect(breakLarge('supercalifragilistic', 20).join('')).toBe('supercalifragilistic');
    expect(breakLarge('', 20)).toEqual(['']);
    for (const columns of [38, 80, 132]) {
      for (const size of ['', '--small']) {
        const lines = await banner(
          `${size} "The black cat looks at you, internationalization."`,
          columns,
        );
        expect(Math.max(...lines.map(visibleWidth))).toBeLessThanOrEqual(columns);
      }
    }
  });

  it('takes smaller letters before it breaks a word', async () => {
    expect(await banner('lives', 38)).toEqual(await banner('--small lives', 38));
    expect(await banner('lives', 80)).not.toEqual(await banner('--small lives', 80));
  });

  it('reads lines from a pipe', async () => {
    const { out } = await machine.run('banner -s', { input: 'a\nb\n' });
    expect(out.split('\n')).toHaveLength(3 + 1 + 3 + 1);
  });
});
