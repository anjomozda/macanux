import { beforeEach, describe, expect, it } from 'vitest';
import { decodePercent, encodePercent } from '../../core/percent.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const urldecode = (options: string, input = '') => machine.run(`urldecode ${options}`, { input });

describe('urldecode', () => {
  it.each([
    ['black%20cat', 'black cat'],
    ['black+cat', 'black+cat'],
    ['--form black+cat%2B1', 'black cat+1'],
    ['ma%c4%8Dka', 'mačka'],
    ['%F0%9F%90%88', '\u{1f408}'],
    ['%2520', '%20'],
  ])('urldecode %s', async (options, result) => {
    expect(await urldecode(options)).toEqual({ out: `${result}\n`, err: '', status: 0 });
  });

  it.each([
    ['50% off', '50% off', '% o'],
    ['100%', '100%', '%'],
    ['%zz', '%zz', '%zz'],
    ['a%FFb', 'a%FFb', '%FF'],
    ['%C4%8D%C4', 'č%C4', '%C4'],
    ['%C4%20', '%C4 ', '%C4'],
    ['%ED%A0%80', '%ED%A0%80', '%ED'],
  ])('leaves what is broken in %s alone, and says so', async (text, result, part) => {
    const { out, err, status } = await urldecode(`'${text}'`);
    expect(out).toBe(`${result}\n`);
    expect(err).toContain(`urldecode: "${part}" means nothing, so it stays as it is\n`);
    expect(status).toBe(1);
  });

  it('takes an address apart', async () => {
    const { out } = await urldecode(
      "--query 'https://example.com/a%20b?q=black+cat&empty=&flag&x=1%262=3#part?no=1'",
    );
    expect(out).toBe('q=black cat\nempty=\nflag\nx=1&2=3\n');
    expect((await urldecode("-q 'a=1&b=2'")).out).toBe('a=1\nb=2\n');
    expect((await urldecode("-q 'https://example.com/?'")).out).toBe('');
  });

  it('reads back whatever urlencode has written', async () => {
    const text = 'All of it: !"#$%&\'()*+,/:;<=>?@[\\]^`{|}~ ž€\u{1f408}\tend';
    for (const form of [false, true]) {
      const { text: back, broken } = decodePercent(encodePercent(text, { form }), { form });
      expect(back).toBe(text);
      expect(broken).toEqual([]);
    }
    const { out } = await machine.run('urlencode | urldecode', { input: `${text}\n\n50%\n` });
    expect(out).toBe(`${text}\n\n50%\n`);
  });
});
