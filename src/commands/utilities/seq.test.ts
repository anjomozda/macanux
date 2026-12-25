import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const numbers = async (line: string) =>
  (await machine.run(line)).out.trimEnd().split('\n').join(' ');

describe('seq', () => {
  it.each([
    ['seq 5', '1 2 3 4 5'],
    ['seq 2 4', '2 3 4'],
    ['seq 10 -3 0', '10 7 4 1'],
    ['seq -2 2', '-2 -1 0 1 2'],
    ['seq 5 1', ''],
    ['seq 0 0.1 0.5', '0.0 0.1 0.2 0.3 0.4 0.5'],
    ['seq 1 .25 2', '1.00 1.25 1.50 1.75 2.00'],
    ['seq -w 8 11', '08 09 10 11'],
    ['seq -w -5 5 10', '-5 00 05 10'],
    ['seq -s , 3', '1,2,3'],
    ['seq --separator=" - " 2', '1 - 2'],
  ])('%s', async (line, result) => {
    expect(await numbers(line)).toBe(result);
  });

  it('refuses what would never end or never start', async () => {
    expect((await machine.run('seq 1 0 5')).err).toMatch(/never end/);
    expect((await machine.run('seq one')).err).toMatch(/"one" is not a number/);
    expect((await machine.run('seq 1 2 3 4')).status).toBe(2);
    expect((await machine.run('seq')).status).toBe(2);
  });

  it('can be cut short', async () => {
    expect((await machine.run('seq 999999999 | head -2')).out).toBe('1\n2\n');
    const stop = new AbortController();
    const running = machine.run('seq 999999999', { signal: stop.signal });
    setTimeout(() => stop.abort(), 20);
    expect((await running).status).toBe(130);
  });
});
