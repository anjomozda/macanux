import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const decimal = async (options: string, input = '') =>
  (await machine.run(`decimal ${options}`, { input })).out;

describe('decimal', () => {
  it.each([
    ['0xff', '255'],
    ['0XFF', '255'],
    ['0o52', '42'],
    ['0b1010', '10'],
    ['007', '7'],
    ['--base 7 666', '342'],
    ['--base 2 101', '5'],
    ['--base 16 ff', '255'],
    ['--base 16 0xFF', '255'],
    ['--base 16 0b1', '177'],
    ['-b 36 zz', '1295'],
  ])('%s', async (options, result) => {
    expect(await decimal(options)).toBe(`${result}\n`);
  });

  it('does not mind very large numbers', async () => {
    expect(await decimal(`0x1${'0'.repeat(32)}`)).toBe(`${2n ** 128n}\n`);
    expect(await decimal(`--base 36 ${'z'.repeat(50)}`)).toBe(`${36n ** 50n - 1n}\n`);
  });

  it('reads lines from a pipe', async () => {
    expect(await decimal('', '0x10\n\n 0b11 \n')).toBe('16\n3\n');
  });

  it('shows four systems to somebody who is watching', async () => {
    const { out } = await machine.run('decimal 255 1', { tty: { columns: 38 } });
    expect(stripAnsi(out)).toBe(
      'decimal 255\nhex     ff\noctal   377\nbinary  11111111\n\n' +
        'decimal 1\nhex     1\noctal   1\nbinary  1\n',
    );
  });

  it.each([
    ['ff', /"ff" is not a whole number/],
    ['--base 2 102', /not a number in base 2/],
    ['--base 8 0x10', /not a number in base 8/],
    ['--base 16 0x', /not a number in base 16/],
    ['1.5', /not a whole number/],
  ])('refuses digits that do not exist: %s', async (options, reason) => {
    const { out, err, status } = await machine.run(`decimal ${options}`);
    expect({ out, status }).toEqual({ out: '', status: 1 });
    expect(err).toMatch(reason);
  });

  it.each(['1', '37', '2.5'])('refuses base %s', async (base) => {
    expect((await machine.run(`decimal --base ${base} 1`)).status).toBe(2);
  });
});
