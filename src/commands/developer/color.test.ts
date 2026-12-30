import { describe, expect, it } from 'vitest';
import { AnsiParser, stripAnsi } from '../../terminal/ansi.ts';
import { createMachine } from '../../testing/machine.ts';

describe('color', () => {
  it('prints every notation, and nothing but text in a pipe', async () => {
    const machine = await createMachine();
    const { out } = await machine.run('color "#39ff14"');
    expect(out).toContain('rgb        rgb(57, 255, 20)\n');
    expect(out).toContain('hsl        hsl(111, 100%, 54%)\n');
    expect(out).toContain('oklch      oklch(');
    expect(out).toContain('easy to read');
    expect(out).not.toContain('quick black cat');
  });

  it('reads what it writes', async () => {
    const machine = await createMachine();
    const first = (await machine.run('color rebeccapurple')).out;
    for (const name of ['rgb', 'hsl', 'oklch']) {
      const written = new RegExp(`^${name} +(.*)$`, 'm').exec(first)![1]!;
      expect((await machine.run(`color "${written}"`)).out).toContain('#663399');
    }
  });

  it('judges by the background of the theme', async () => {
    const machine = await createMachine();
    expect((await machine.run('color black')).out).toContain('1.00:1, hard to read');
  });

  it('shows a real sample that fits on a phone', async () => {
    const machine = await createMachine();
    const { out } = await machine.run('color tomato', { tty: { columns: 38 } });
    const segments = new AnsiParser().parse(out);
    expect(segments.some(({ style }) => style.backgroundRgb === '#ff6347')).toBe(true);
    expect(segments.some(({ style }) => style.rgb === '#ff6347')).toBe(true);
    expect(
      stripAnsi(out)
        .split('\n')
        .filter((text) => text.length > 38),
    ).toEqual([]);
  });

  it('does not make up colours', async () => {
    const machine = await createMachine();
    expect(await machine.run('color nonsense')).toMatchObject({ status: 2, out: '' });
  });
});
