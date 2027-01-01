import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const factor = async (options: string, input = '') =>
  (await machine.run(`factor ${options}`, { input })).out;

describe('factor', () => {
  it.each([
    ['360', '360: 2 2 2 3 3 5'],
    ['2', '2: 2'],
    ['97', '97: 97'],
    ['49', '49: 7 7'],
    ['561', '561: 3 11 17'],
    ['1000000007', '1000000007: 1000000007'],
    ['999999999999999989', '999999999999999989: 999999999999999989'],
    ['999999866000004473', '999999866000004473: 999999929 999999937'],
    ['999999874000003969', '999999874000003969: 999999937 999999937'],
    ['576460752303423488', `576460752303423488:${' 2'.repeat(59)}`],
    ['007', '7: 7'],
    ['1', '1:'],
    ['0', '0:'],
  ])('takes %s apart', async (number, result) => {
    expect(await factor(number)).toBe(`${result}\n`);
  });

  it('reads numbers from arguments or standard input', async () => {
    expect(await factor('4 9')).toBe('4: 2 2\n9: 3 3\n');
    expect(await factor('', '6 10\n\n15\n')).toBe('6: 2 3\n10: 2 5\n15: 3 5\n');
  });

  it('goes on after something that is not a number it can take', async () => {
    const { out, err, status } = await machine.run('factor x -4 1.5 1000000000000000000 6');
    expect(out).toBe('6: 2 3\n');
    expect(err.trim().split('\n')).toHaveLength(4);
    expect(status).toBe(1);
  });

  it('stops on Ctrl+C', async () => {
    const abort = new AbortController();
    const input = '999999866000004473\n'.repeat(100_000);
    const running = machine.run('factor', { input, signal: abort.signal });
    setTimeout(() => abort.abort(), 20);
    expect((await running).status).toBe(130);
  });

  it('has something to say about 9 and 99', async () => {
    await machine.run('factor 10');
    expect(machine.said).toEqual([]);
    await machine.run('factor 9');
    await machine.run('factor 99');
    expect(machine.said).toHaveLength(2);
    expect(machine.said[0]).not.toBe(machine.said[1]);
  });
});
