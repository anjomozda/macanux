import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const binary = async (options: string, input = '') =>
  (await machine.run(`binary ${options}`, { input })).out;

describe('binary', () => {
  it.each([
    ['0', '00000000'],
    ['42', '00101010'],
    ['0x2a', '00101010'],
    ['0o52', '00101010'],
    ['0b101010', '00101010'],
    ['300', '00000001 00101100'],
    ['4294967296', '00000001 00000000 00000000 00000000 00000000'],
    ['1 2', '00000001\n00000010'],
    ['hi', '01101000 01101001'],
    ['"a b"', '01100001 00100000 01100010'],
    ['a b', '01100001 00100000 01100010'],
    ['é', '11000011 10101001'],
    ['a 1', '01100001 00100000 00110001'],
  ])('binary %s', async (value, result) => {
    expect(await binary(value)).toBe(`${result}\n`);
  });

  it.each([
    ['01101000', 'h'],
    ['"01101000 01101001"', 'hi'],
    ['01101000 01101001', 'hi'],
    ['0110100001101001', 'hi'],
    ['0110_1000', 'h'],
    ['11000011 10101001', 'é'],
    ['0b101010', '42'],
    ['0b1 0b10', '1\n2'],
  ])('binary --decode %s', async (value, result) => {
    expect(await binary(`--decode ${value}`)).toBe(`${result}\n`);
  });

  it('works on every line of standard input, there and back', async () => {
    expect(await binary('', '1\nhi\n')).toBe('00000001\n01101000 01101001\n');
    const text = 'first line\n\nMačka, naravno\n';
    const { out } = await machine.run('binary | binary --decode', { input: text });
    expect(out).toBe(text);
  });

  it.each([
    ['01102', /"01102" is not binary/],
    ['hello', /"hello" is not binary/],
    ['101010', /0b in front/],
    ['11111111', /not text.*0b in front/],
  ])('says why it cannot decode %s', async (value, reason) => {
    const { out, err, status } = await machine.run(`binary --decode ${value}`);
    expect({ out, status }).toEqual({ out: '', status: 1 });
    expect(err).toMatch(reason);
  });
});
