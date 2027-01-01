import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
  machine.system.fs.writeFile('/tmp/one', 'ant\ncat\ndog\n');
  machine.system.fs.writeFile('/tmp/two', 'cat\neel\n');
});
const comm = async (options: string, input = '') => machine.run(`comm ${options}`, { input });

describe('comm', () => {
  it('prints three columns', async () => {
    expect(await comm('/tmp/one /tmp/two')).toEqual({
      out: 'ant\n\t\tcat\ndog\n\teel\n',
      err: '',
      status: 0,
    });
  });

  it.each([
    ['-1', '\tcat\neel\n'],
    ['-2', 'ant\n\tcat\ndog\n'],
    ['-3', 'ant\ndog\n\teel\n'],
    ['-12', 'cat\n'],
    ['-13', 'eel\n'],
    ['-23', 'ant\ndog\n'],
    ['-123', ''],
  ])('leaves out columns with %s', async (options, result) => {
    expect((await comm(`${options} /tmp/one /tmp/two`)).out).toBe(result);
  });

  it('takes standard input for one of the files', async () => {
    expect((await comm('-12 - /tmp/two', 'eel\n')).out).toBe('eel\n');
    expect((await comm('-12 /tmp/one -', 'dog\n')).out).toBe('dog\n');
    expect((await comm('- -', 'a\n')).status).toBe(2);
  });

  it('keeps repeated lines apart', async () => {
    expect((await comm('- /tmp/two', 'cat\ncat\n')).out).toBe('\t\tcat\ncat\n\teel\n');
  });

  it('complains about a file that is not sorted, and still does its best', async () => {
    const { out, err, status } = await comm('- /tmp/two', 'eel\ncat\nant\n');
    expect(status).toBe(1);
    expect(err).toBe('comm: - is not sorted\n');
    expect(out).toBe('\tcat\n\t\teel\ncat\nant\n');
  });

  it('prints nothing when a file is missing', async () => {
    const { out, err, status } = await comm('/tmp/one /tmp/nothing');
    expect({ out, status }).toEqual({ out: '', status: 1 });
    expect(err).toContain('/tmp/nothing');
  });
});
