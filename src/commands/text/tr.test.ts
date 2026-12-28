import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { expandSet } from './tr.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const tr = async (options: string, input: string) =>
  (await machine.run(`tr ${options}`, { input })).out;

describe('tr', () => {
  it.each([
    ['a-z A-Z', 'Meow, 9 lives', 'MEOW, 9 LIVES'],
    ['[:upper:] [:lower:]', 'MEOW', 'meow'],
    ['abc xy', 'aabbcc', 'xxyyyy'],
    ["' ' '\\n'", 'a b c', 'a\nb\nc'],
    ["'\\n' ,", 'a\nb\n', 'a,b,'],
    ["'\\\\' /", 'C:\\cat', 'C:/cat'],
    ['* x', 'a*b', 'axb'],
    ['a- +_', 'a-b', '+_b'],
    ['c ć', 'macan', 'maćan'],
  ])('tr %s replaces', async (options, input, result) => {
    expect(await tr(options, input)).toBe(result);
  });

  it('deletes', async () => {
    expect(await tr('-d 0-9', 'a1b22c')).toBe('abc');
    expect(await tr('-d [:punct:]', 'No! Why? {ok}')).toBe('No Why ok');
    expect(await tr('-cd [:digit:]', 'call 555-0199\n')).toBe('5550199');
  });

  it('squeezes, also across the pieces that a pipe delivers', async () => {
    expect(await tr("-s ' '", 'a   b    c')).toBe('a b c');
    expect(await tr('-s a-z', 'aabb  cc')).toBe('ab  c');
    expect(await tr('-s ab x', 'aabbcc')).toBe('xcc');
    expect(await tr('-ds 0-9 o', 'f1oo2ood')).toBe('fod');
    const { out } = await machine.run('cat ~/welcome.txt | tr -s "\\n" | grep -c "^$"');
    expect(out.trim()).toBe('0');
  });

  it('works with everything else', async () => {
    expect(await tr("-c a-z '\\n'", 'one two,three')).toBe('one\ntwo\nthree');
    expect(await tr("-cs a-z '\\n'", 'one,  two')).toBe('one\ntwo');
  });

  it('expands sets', () => {
    expect(expandSet('a-e').join('')).toBe('abcde');
    expect(expandSet('[:digit:]x-z').join('')).toBe('0123456789xyz');
    expect(expandSet('\\t\\\\-')).toEqual(['\t', '\\', '-']);
    expect(expandSet('[]')).toEqual(['[', ']']);
  });

  it.each(['z-a b', '[:cat:] x', 'a', '-d a b', "'' x", "a ''"])(
    'explains what is wrong with tr %s',
    async (options) => {
      const { status, err } = await machine.run(`tr ${options}`, { input: 'x' });
      expect(status, err).toBe(2);
    },
  );
});
