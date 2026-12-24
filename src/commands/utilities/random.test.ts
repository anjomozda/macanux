import { beforeEach, describe, expect, it } from 'vitest';
import { seededRng } from '../../core/random.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { drawPositions } from './random.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const random = async (options: string, input?: string) =>
  (await machine.run(`random ${options}`, input === undefined ? {} : { input })).out
    .trimEnd()
    .split('\n');
const sorted = (numbers: readonly string[]) =>
  [...new Set(numbers)].map(Number).sort((a, b) => a - b);

describe('random', () => {
  it('includes both ends', async () => {
    expect(sorted(await random('6 -n 500'))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(sorted(await random('10 13 -n 500'))).toEqual([10, 11, 12, 13]);
    expect(sorted(await random('-1 1 -n 500'))).toEqual([-1, 0, 1]);
    expect(await random('7 7')).toEqual(['7']);
  });

  it('goes from 1 to 100 on its own', async () => {
    const all = sorted(await random('--count 5000'));
    expect(all[0]).toBe(1);
    expect(all.at(-1)).toBe(100);
    expect(all).toHaveLength(100);
  });

  it('chooses between words, and between lines', async () => {
    const drinks = await random('tea coffee milk -n 200');
    expect([...new Set(drinks)].sort()).toEqual(['coffee', 'milk', 'tea']);
    expect(['a b', 'c d']).toContain((await random('', 'a b\nc d\n'))[0]);
    expect([...new Set(await random('1 2 3 -n 100'))].sort(), 'three numbers are a list').toEqual([
      '1',
      '2',
      '3',
    ]);
  });

  it('does not repeat itself when it must not', async () => {
    expect(sorted(await random('20 -u -n 20'))).toHaveLength(20);
    expect((await random('a b a c -u -n 3')).sort()).toEqual(['a', 'b', 'c']);
    const huge = await random('1 9000000000000000 -u -n 1000');
    expect(new Set(huge).size).toBe(1000);
  });

  it('draws every order equally often', () => {
    const rng = seededRng(4);
    const orders = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const order = drawPositions(rng, 3, 3).join('');
      orders.set(order, (orders.get(order) ?? 0) + 1);
    }
    expect(orders.size).toBe(6);
    for (const times of orders.values()) expect(Math.abs(times - 1000)).toBeLessThan(150);
  });

  it.each([
    ['6 -u -n 7', /only 6 different/],
    ['a a -u -n 2', /only 1 different/],
    ['0', /nothing between 1 and 0/],
    ['5 1', /nothing between 5 and 1/],
    ['-n 0', /between 1 and/],
    ['-n 1.5', /between 1 and/],
  ])('says why it cannot do %s', async (options, reason) => {
    const { status, err } = await machine.run(`random ${options}`);
    expect(status).toBe(2);
    expect(err).toMatch(reason);
  });
});
