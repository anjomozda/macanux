import { describe, expect, it } from 'vitest';
import { FONTS, parseFont } from '../../fonts/index.ts';
import { LETTERS } from '../../mascot/letters.ts';
import { visibleWidth } from '../../terminal/layout.ts';
import { createMachine } from '../../testing/machine.ts';

const machine = await createMachine();
const figlet = async (options: string, input?: string) =>
  (await machine.run(`figlet ${options}`, input === undefined ? {} : { input })).out
    .trimEnd()
    .split('\n');

describe('the fonts', () => {
  it('are slim, tall and slanted', () => {
    expect([...FONTS.keys()].sort()).toEqual(['slanted', 'slim', 'tall']);
  });

  it.each([...FONTS])('%s has every letter, all equally high', (_, font) => {
    expect([...font.glyphs.keys()].sort()).toEqual([...LETTERS.keys()].sort());
    for (const [char, rows] of font.glyphs) {
      expect(rows, char).toHaveLength(font.height);
      expect(new Set(rows.map((row) => row.length)).size, char).toBe(1);
      expect(rows.join(''), char).toMatch(char === ' ' ? /^\.+$/ : /^[o.]*o[o.]*$/);
    }
    const shapes = new Set([...font.glyphs.values()].map((rows) => rows.join('/')));
    expect(shapes.size).toBe(font.glyphs.size);
  });

  it('are read from a simple format', () => {
    const font = parseFont('ink: #\nheight: 2\n\nA  B\noo o\n o oo\n');
    expect(font).toMatchObject({ ink: '#', lean: 0, height: 2 });
    expect(font.glyphs.get('A')).toEqual(['oo', '.o']);
    expect(font.glyphs.get('B')).toEqual(['o.', 'oo']);
  });
});

describe('figlet', () => {
  it('writes in the slim font by default', async () => {
    expect(await figlet('Hi')).toEqual(['█ █ ███', '█ █  █', '███  █', '█ █  █', '█ █ ███']);
    expect(await figlet('--font slim Hi')).toEqual(await figlet('Hi'));
  });

  it('has other fonts', async () => {
    expect(await figlet('-f tall Hi')).toHaveLength(7);
    const slanted = await figlet('-f slanted I');
    expect(slanted).toEqual(['    ///', '    /', '   /', '  /', '///']);
  });

  it('does not know other fonts', async () => {
    const { err, status } = await machine.run('figlet --font gothic Hi');
    expect(status).toBe(2);
    expect(err).toContain('--font must be one of');
  });

  it('centres every line', async () => {
    const left = await figlet('--width 27 Hi');
    expect(await figlet('--center --width 27 Hi')).toEqual(left.map((row) => ' '.repeat(10) + row));
  });

  it('breaks at the width, for every font', async () => {
    for (const font of FONTS.keys()) {
      for (const width of [16, 38]) {
        const lines = await figlet(`-f ${font} -c -w ${width} "the black cat, internationalized"`);
        expect(Math.max(...lines.map(visibleWidth)), font).toBeLessThanOrEqual(width);
        expect(lines.length).toBeGreaterThan(10);
      }
    }
  });

  it('fits on the screen by itself', async () => {
    const { out } = await machine.run('figlet -f tall "nine lives of a cat"', {
      tty: { columns: 38 },
    });
    expect(Math.max(...out.split('\n').map(visibleWidth))).toBeLessThanOrEqual(38);
  });

  it('refuses a width that holds no letter', async () => {
    for (const width of ['2', '12.5', '100000']) {
      expect((await machine.run(`figlet -w ${width} Hi`)).status).toBe(2);
    }
  });

  it('shows a sample of each font', async () => {
    const { out, status } = await machine.run('figlet --list', { tty: { columns: 38 } });
    expect(status).toBe(0);
    for (const name of FONTS.keys()) expect(out).toContain(name);
    expect(Math.max(...out.split('\n').map((line) => visibleWidth(line)))).toBeLessThanOrEqual(38);
  });

  it('reads lines from a pipe', async () => {
    expect(await figlet('', 'a\nb\n')).toHaveLength(5 + 1 + 5);
  });
});
