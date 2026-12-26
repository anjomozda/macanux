import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

describe('coinflip', () => {
  it('is fair, and loses no coins', async () => {
    const machine = await createMachine();
    const { out } = await machine.run('coinflip 100000');
    const [heads, tails, edge = 0] = [...out.matchAll(/\d+/g)].map(Number);
    expect(heads! + tails! + edge).toBe(100_000);
    expect(heads! / tails!).toBeCloseTo(1, 1);
    expect(edge).toBeLessThan(60);
  });

  it('says heads or tails for one coin', async () => {
    const machine = await createMachine();
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) seen.add((await machine.run('flip')).out);
    expect(seen).toEqual(new Set(['heads\n', 'tails\n']));
    expect(machine.said).toEqual([]);
  });

  it('lands on its edge once in a very long time', async () => {
    const machine = await createMachine({ rng: () => 0 });
    expect((await machine.run('coinflip')).out).toBe('edge\n');
    expect(machine.said.at(-1)).toMatch(/mine now/);
  });

  it.each(['0', '-1', '1.5', 'many', '99999999'])('does not flip %s coins', async (times) => {
    const machine = await createMachine();
    expect((await machine.run(`coinflip -- ${times}`)).status).toBe(2);
  });
});
