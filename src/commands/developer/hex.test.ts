import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
const BYTES = Uint8Array.from({ length: 300 }, (_, index) => (index * 7) % 256);
beforeEach(async () => {
  machine = await createMachine();
  machine.system.fs.writeFile('/tmp/bytes', BYTES);
  machine.system.fs.writeFile('/tmp/meow', 'Meow, said the cat.\n\0');
});
const hex = async (options: string, input = '') =>
  (await machine.run(`hex ${options}`, { input })).out;

describe('hex', () => {
  it.each([
    ['255', 'ff'],
    ['0', '0'],
    ['0xff', 'ff'],
    ['0b11111', '1f'],
    ['18446744073709551616', '10000000000000000'],
    ['10 11', 'a\nb'],
  ])('writes the number %s', async (number, result) => {
    expect(await hex(number)).toBe(`${result}\n`);
  });

  it('shows what is in a file', async () => {
    expect(await hex('/tmp/meow')).toBe(
      [
        '00000000: 4d65 6f77 2c20 7361 6964 2074 6865 2063  Meow, said the c',
        '00000010: 6174 2e0a 00                             at...',
        '',
      ].join('\n'),
    );
    expect(await hex('', 'hi\n')).toBe(`00000000: 6869 0a                                  hi.\n`);
    expect(await hex('/dev/null')).toBe('');
  });

  it('shows only a part', async () => {
    const part = await hex('--skip 16 --length 3 /tmp/meow');
    expect(part).toBe('00000010: 6174 2e                                  at.\n');
    expect(await hex('-s 5 -n 1 /tmp/meow')).toMatch(/^00000005: 20 +\n$/);
    expect(await hex('-n 0 /tmp/meow')).toBe('');
    expect(await hex('-s 99999 /tmp/meow')).toBe('');
    for (const options of ['-s -1', '-n 1.5']) {
      expect(await machine.run(`hex ${options} /tmp/meow`)).toMatchObject({ status: 2 });
    }
  });

  it('puts 8 bytes in a row on a phone', async () => {
    const { out } = await machine.run('hex /tmp/bytes', { tty: { columns: 36 } });
    const lines = stripAnsi(out).trimEnd().split('\n');
    expect(lines).toHaveLength(Math.ceil(300 / 8));
    expect(lines[1]).toMatch(/^0008: 383f 464d 545b 6269 {2}8\?FMT\[bi$/);
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(36);
  });

  it('dims the zeros and what cannot be read', async () => {
    const { out } = await machine.run('hex -s 19 /tmp/meow', { tty: {} });
    const { out: plain } = await machine.run('hex -n 2 /tmp/meow', { tty: {} });
    const colours = (text: string) => new Set(text.match(/\u001b\[[\d;]+m/g));
    expect(colours(out).size).toBeLessThan(colours(plain).size);
  });

  it('decodes digits and its own dumps', async () => {
    expect(await hex('--decode 6d656f77')).toBe('meow');
    expect(await hex('-d 6D 65 6f77')).toBe('meow');
    expect(await hex('-d', '6d65\n6f77\n')).toBe('meow');
    expect(await hex('-d 0xff 0x10')).toBe('255\n16\n');
    const back = await machine.run('hex /tmp/meow | hex --decode');
    expect(back.out).toBe('Meow, said the cat.\n\0');
    expect((await machine.run('hex -d 6869', { tty: {} })).out).toBe('hi\n');
  });

  it('brings every byte back', async () => {
    await machine.run('hex /tmp/bytes | hex --decode --output /tmp/copy');
    expect([...machine.system.fs.readBytes('/tmp/copy')]).toEqual([...BYTES]);
  });

  it.each([
    ['-d xyz', /not hexadecimal/],
    ['-d 123', /half a byte/],
    ['-d ff', /not text.*--output/],
    ['/tmp/nothing', /\/tmp\/nothing/],
  ])('says what is wrong with %s', async (options, reason) => {
    const { out, err, status } = await machine.run(`hex ${options}`);
    expect({ out, status }).toEqual({ out: '', status: 1 });
    expect(err).toMatch(reason);
  });
});
