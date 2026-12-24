import { describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine } from '../../testing/machine.ts';
import { drawDice, parseDice } from './dice.ts';

describe('dice', () => {
  it('reads the notation of tabletop games', () => {
    expect(parseDice('2d6+1')).toEqual({ count: 2, sides: 6, bonus: 1 });
    expect(parseDice('d20')).toEqual({ count: 1, sides: 20, bonus: 0 });
    expect(parseDice('3D8-2')).toEqual({ count: 3, sides: 8, bonus: -2 });
    expect(parseDice('d%')).toEqual({ count: 1, sides: 100, bonus: 0 });
  });

  it('shows every die and adds them up', async () => {
    const machine = await createMachine();
    const { out } = await machine.run('dice 4d6+2');
    const [, list = '', total] = /^4d6: ([\d +]+) = (\d+)$/m.exec(out) ?? [];
    const numbers = list.split(' + ').map(Number);
    expect(numbers).toHaveLength(5);
    expect(numbers.at(-1)).toBe(2);
    expect(numbers.reduce((sum, value) => sum + value, 0)).toBe(Number(total));
    expect((await machine.run('dice')).out).toMatch(/^d6: [1-6]\n$/);
    expect((await machine.run('dice d20 2d4')).out.trimEnd().split('\n')).toHaveLength(2);
  });

  it('can roll everything a die has, and nothing else', async () => {
    const machine = await createMachine();
    const { out } = await machine.run('dice 100d6');
    const seen = new Set(
      out
        .slice(out.indexOf(':') + 1, out.indexOf('='))
        .split(' + ')
        .map(Number),
    );
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it.each(['0d6', '101d6', 'd0', '2x6', 'd6+', '1d9999999'])('refuses %s', async (text) => {
    const machine = await createMachine();
    expect(await machine.run(`dice ${text}`)).toMatchObject({ status: 2, out: '' });
  });

  it('draws faces that have as many pips as they should', async () => {
    for (let value = 1; value <= 6; value++) {
      const pips = drawDice([value]).join('').split('●').length - 1;
      expect(pips).toBe(value);
    }
    const machine = await createMachine();
    const wide = await machine.run('dice 3d6', { tty: { columns: 80 } });
    expect(stripAnsi(wide.out).split('\n')[0]).toHaveLength(23);
    const narrow = await machine.run('dice 3d6', { tty: { columns: 20 } });
    expect(stripAnsi(narrow.out)).toMatch(/^3d6:/);
  });
});
