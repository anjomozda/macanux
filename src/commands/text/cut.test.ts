import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { parseRanges } from './cut.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const cut = async (options: string, input: string) =>
  (await machine.run(`cut ${options}`, { input })).out;

describe('cut', () => {
  it.each([
    ['-d , -f 2', 'a,b,c\n', 'b\n'],
    ['-d , -f 3,1', 'a,b,c\n', 'a,c\n'],
    ['-d , -f 2-', 'a,b,c\n', 'b,c\n'],
    ['-d , -f -2', 'a,b,c\n', 'a,b\n'],
    ['-d , -f 9', 'a,b,c\n', '\n'],
    ['-f 2', 'a\tb c\td\n', 'b c\n'],
    ["-d '\\t' -f 1", 'a\tb\n', 'a\n'],
    ['-c 1-3,5', 'abcdefg\n', 'abce\n'],
    ['-c 2', '\u{1f408}x\n', 'x\n'],
    ['-d , -f 1', 'nothing here\na,b\n', 'nothing here\na\n'],
    ['-s -d , -f 1', 'nothing here\na,b\n', 'a\n'],
    ['-d :: -f 2', 'a::b::c\n', 'b\n'],
  ])('cut %s', async (options, input, result) => {
    expect(await cut(options, input)).toBe(result);
  });

  it('reads files', async () => {
    const { out } = await machine.run('cut -d , -f 1 Documents/groceries.csv | head -2');
    expect(out.split('\n')).toHaveLength(3);
    expect(out).not.toContain(',');
  });

  it('understands lists, and says what it does not understand', async () => {
    expect(parseRanges('1,3-5,8-,-2')).toEqual([
      [1, 1],
      [3, 5],
      [8, Infinity],
      [1, 2],
    ]);
    for (const options of ['', '-f 1 -c 1', '-f 0', '-f 3-2', '-f a', '-f -', '-f 1, ']) {
      const { status, err } = await machine.run(`cut ${options}`, { input: 'x\n' });
      expect(status, err).toBe(2);
    }
  });
});
