import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const nl = async (options: string, input: string) =>
  (await machine.run(`nl ${options}`, { input })).out;

describe('nl', () => {
  it('numbers lines that are not empty, aligned to the right', async () => {
    expect(await nl('', 'a\n\nb\n')).toBe('     1  a\n\n     2  b\n');
    const lines = (await nl('-w 3', 'x\n'.repeat(100))).split('\n');
    expect(lines[0]).toBe('  1  x');
    expect(lines[8]).toBe('  9  x');
    expect(lines[99]).toBe('100  x');
  });

  it('can number all of them, from anywhere', async () => {
    expect(await nl('--all -w 1', 'a\n\nb')).toBe('1  a\n2\n3  b\n');
    expect(await nl('-v 98 -w 3', 'a\nb\nc\n')).toBe(' 98  a\n 99  b\n100  c\n');
    expect(await nl('--start=-1 -w 2', 'a\nb\nc\n')).toBe('-1  a\n 0  b\n 1  c\n');
  });

  it('goes on counting in the next file', async () => {
    await machine.run('echo one > a; echo two > b');
    expect((await machine.run('nl -w 1 a b')).out).toBe('1  one\n2  two\n');
    const { out, err, status } = await machine.run('nl -w 1 a missing b');
    expect(out).toBe('1  one\n2  two\n');
    expect(err).toMatch(/^nl: missing: /);
    expect(status).toBe(1);
  });

  it.each(['-w 0', '-w 1.5', '-v 1.5', '-w 1000'])('refuses %s', async (options) => {
    expect((await machine.run(`nl ${options}`, { input: 'x' })).status).toBe(2);
  });
});
