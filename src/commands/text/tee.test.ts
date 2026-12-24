import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const read = (name: string) => machine.system.fs.readText(`/home/anjo/${name}`);

describe('tee', () => {
  it('shows the text and keeps it', async () => {
    const { out, status } = await machine.run('tee a.txt b.txt', { input: 'one\ntwo\n' });
    expect(out).toBe('one\ntwo\n');
    expect(status).toBe(0);
    expect(read('a.txt')).toBe('one\ntwo\n');
    expect(read('b.txt')).toBe('one\ntwo\n');
  });

  it('starts a file again, or adds to it', async () => {
    await machine.run('echo 1 | tee log > /dev/null; echo 2 | tee log; echo 3 | tee -a log');
    expect(read('log')).toBe('2\n3\n');
    await machine.run('tee log', { input: '' });
    expect(read('log'), 'nothing is also something').toBe('');
  });

  it('works in the middle of a pipe', async () => {
    const { out } = await machine.run('seq 5000 | tee numbers | tail -1');
    expect(out).toBe('5000\n');
    expect(read('numbers').trimEnd().split('\n')).toHaveLength(5000);
  });

  it('reports a file that cannot be written, and still fills the others', async () => {
    const { out, err, status } = await machine.run('tee Documents /etc/motd fine.txt', {
      input: 'text',
    });
    expect(out).toBe('text');
    expect(err).toMatch(/^tee: Documents: .*\ntee: \/etc\/motd: Permission denied\n$/);
    expect(status).toBe(1);
    expect(read('fine.txt')).toBe('text');
  });
});
