import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const urlencode = async (options: string, input = '') =>
  (await machine.run(`urlencode ${options}`, { input })).out;

describe('urlencode', () => {
  it.each([
    ['"black cat"', 'black%20cat'],
    ['black cat', 'black%20cat'],
    ['a-Z_0.9~', 'a-Z_0.9~'],
    ['"!\'()*"', '%21%27%28%29%2A'],
    ['"a+b=c&d/e?f#g%"', 'a%2Bb%3Dc%26d%2Fe%3Ff%23g%25'],
    ['mačka', 'ma%C4%8Dka'],
    ['\u{1f408}', '%F0%9F%90%88'],
    ['--form "a b+c"', 'a+b%2Bc'],
    ['--keep /: "https://a b"', 'https://a%20b'],
  ])('urlencode %s', async (options, result) => {
    expect(await urlencode(options)).toBe(`${result}\n`);
  });

  it('agrees with the browser about everything else', async () => {
    const text = 'https://example.com/?q=žuta mačka&x=€';
    expect(await urlencode(`'${text}'`)).toBe(`${encodeURIComponent(text)}\n`);
  });

  it('reads lines from a pipe', async () => {
    expect(await urlencode('', 'a b\n\nc/d')).toBe('a%20b\n\nc%2Fd\n');
  });
});
