import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
  machine.system.fs.writeFile('/tmp/numbers', '1\n2\n3\n');
  machine.system.fs.writeFile('/tmp/letters', 'a\nb\n');
});
const paste = async (options: string, input = '') =>
  (await machine.run(`paste ${options}`, { input })).out;

describe('paste', () => {
  it('puts files next to each other, also when one is shorter', async () => {
    expect(await paste('/tmp/numbers /tmp/letters')).toBe('1\ta\n2\tb\n3\t\n');
    expect(await paste('/tmp/letters /tmp/numbers')).toBe('a\t1\nb\t2\n\t3\n');
  });

  it.each([
    ['-d ,', '1,a,1\n2,b,2\n3,,3\n'],
    ['-d ,:', '1,a:1\n2,b:2\n3,:3\n'],
    ["-d '\\t|'", '1\ta|1\n2\tb|2\n3\t|3\n'],
    ["-d '\\0'", '1a1\n2b2\n33\n'],
    ["-d ''", '1a1\n2b2\n33\n'],
    ["-d '\\\\'", '1\\a\\1\n2\\b\\2\n3\\\\3\n'],
    ["-d '\\n-'", '1\na-1\n2\nb-2\n3\n-3\n'],
  ])('separates columns with %s', async (options, result) => {
    expect(await paste(`${options} /tmp/numbers /tmp/letters /tmp/numbers`)).toBe(result);
  });

  it('turns a file into one line', async () => {
    expect(await paste('--serial /tmp/numbers /tmp/letters')).toBe('1\t2\t3\na\tb\n');
    expect(await paste('-s -d +- /tmp/numbers')).toBe('1+2-3\n');
    expect(await paste('-s -d ,', 'x\ny\n')).toBe('x,y\n');
  });

  it('takes standard input, line by line for every -', async () => {
    expect(await paste('- /tmp/letters', 'x\ny\n')).toBe('x\ta\ny\tb\n');
    expect(await paste('- -', '1\n2\n3\n4\n5\n')).toBe('1\t2\n3\t4\n5\t\n');
    expect(await paste('- /tmp/letters -', '1\n2\n3\n4\n')).toBe('1\ta\t2\n3\tb\t4\n');
    expect(await paste('', 'as\nit is\n')).toBe('as\nit is\n');
    expect(await paste('-')).toBe('');
  });

  it('prints nothing when a file is missing, because the columns would be wrong', async () => {
    const { out, err, status } = await machine.run('paste /tmp/numbers /tmp/nothing');
    expect({ out, status }).toEqual({ out: '', status: 1 });
    expect(err).toContain('/tmp/nothing');
  });
});
