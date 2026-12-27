import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
  await machine.run('mkdir -p a/b; echo -n 123 > a/x; echo -n 12345 > a/b/y; echo -n 1 > a/b/.z');
});
const out = async (line: string) => (await machine.run(line)).out;

describe('du', () => {
  it('adds up everything below a directory', async () => {
    expect(await out('du a')).toBe('6\ta/b\n9\ta\n');
    expect(await out('du -a a')).toBe('1\ta/b/.z\n5\ta/b/y\n6\ta/b\n3\ta/x\n9\ta\n');
    expect(await out('cd a; du')).toBe('6\t./b\n9\t.\n');
    expect(await out('cd; du a/x')).toBe('3\ta/x\n');
  });

  it('can stay on the surface', async () => {
    expect(await out('du -s a a/b')).toBe('9\ta\n6\ta/b\n');
    expect(await out('du -a -d 1 a')).toBe('6\ta/b\n3\ta/x\n9\ta\n');
    expect((await machine.run('du -s -d 1 a')).status).toBe(2);
  });

  it('can be sorted', async () => {
    const sizes = (await out('du / | sort -n')).trimEnd().split('\n').map(Number.parseFloat);
    expect(sizes).toEqual([...sizes].sort((x, y) => x - y));
    expect((await out('du -a a | sort -n | tail -1')).trim()).toBe('9\ta');
  });

  it('shows sizes that people can read, and what it may not look into', async () => {
    await machine.run(`echo -n ${'x'.repeat(2048)} > big`);
    expect(stripAnsi((await machine.run('du big', { tty: {} })).out)).toBe(' 2.0K\tbig\n');
    expect((await machine.run('du /root')).err).toBe('du: /root: Permission denied\n');
    expect((await machine.run('du nowhere')).status).toBe(1);
  });
});
