import { beforeEach, describe, expect, it } from 'vitest';
import { seededRng } from '../../core/random.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
  machine.system.fs.writeFile('/tmp/cats', 'a\nb\nc\nd\ne\n');
});
const shuf = async (options: string, input = '') =>
  (await machine.run(`shuf ${options}`, { input })).out.split('\n').slice(0, -1);

describe('shuf', () => {
  it('prints the same lines in another order', async () => {
    const lines = await shuf('/tmp/cats');
    expect([...lines].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(lines).not.toEqual(['a', 'b', 'c', 'd', 'e']);
    expect((await shuf('', 'x\nx\ny\n')).sort()).toEqual(['x', 'x', 'y']);
  });

  it('follows the random generator', async () => {
    const order = async (value: number) => {
      const other = await createMachine({ rng: () => value });
      return (await other.run('shuf -e a b c')).out;
    };
    expect(await order(0)).toBe('a\nb\nc\n');
    expect(await order(0.999)).toBe('c\na\nb\n');
  });

  it('makes every order equally likely', async () => {
    const other = await createMachine({ rng: seededRng(1) });
    const seen = new Map<string, number>();
    for (let i = 0; i < 1200; i++) {
      const { out } = await other.run('shuf -e a b c');
      seen.set(out, (seen.get(out) ?? 0) + 1);
    }
    expect(seen.size).toBe(6);
    for (const count of seen.values()) expect(Math.abs(count - 200)).toBeLessThan(50);
  });

  it('gives only as many as asked for', async () => {
    expect(await shuf('--head-count 3 /tmp/cats')).toHaveLength(3);
    expect(new Set(await shuf('-n 3 /tmp/cats')).size).toBe(3);
    expect(await shuf('-n 9 /tmp/cats')).toHaveLength(5);
    expect(await shuf('-n 0 /tmp/cats')).toEqual([]);
  });

  it('shuffles its arguments', async () => {
    expect((await shuf('--echo tea "black coffee" milk')).sort()).toEqual([
      'black coffee',
      'milk',
      'tea',
    ]);
    expect(await shuf('-e')).toEqual([]);
  });

  it('shuffles a range of numbers', async () => {
    const all = await shuf('--input-range 1-49');
    expect(all.map(Number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 49 }, (_, i) => i + 1),
    );
    expect(await shuf('-i 7-7')).toEqual(['7']);
    const few = await shuf('-i 1-1000000000000 -n 4');
    expect(new Set(few).size).toBe(4);
  });

  it.each([
    '-i 5-1',
    '-i cat',
    '-i 1-1000000',
    '-i 1-3 -e a',
    '-i 1-3 /tmp/cats',
    '-n -1 /tmp/cats',
    '-n 1.5 /tmp/cats',
    '/tmp/cats /tmp/cats',
  ])('refuses %s', async (options) => {
    expect((await machine.run(`shuf ${options}`)).status).toBe(2);
  });

  it('reports a missing file', async () => {
    const { err, status } = await machine.run('shuf /tmp/nothing');
    expect(status).toBe(1);
    expect(err).toContain('/tmp/nothing');
  });
});
