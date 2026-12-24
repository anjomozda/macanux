import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});

async function diff(a: string | Uint8Array, b: string | Uint8Array, options = '') {
  machine.system.fs.writeFile('/home/anjo/a', a);
  machine.system.fs.writeFile('/home/anjo/b', b);
  return machine.run(`diff ${options} a b`);
}

describe('diff', () => {
  it('says nothing about equal files', async () => {
    expect(await diff('one\ntwo\n', 'one\ntwo\n')).toEqual({ out: '', err: '', status: 0 });
    expect((await diff('', '')).status).toBe(0);
  });

  it('shows changes in the format that patch understands', async () => {
    const lines = Array.from({ length: 12 }, (_, i) => `${i + 1}`);
    const changed = lines.flatMap((line) => (line === '6' ? ['six', 'and a half'] : [line]));
    const { out, status } = await diff(`${lines.join('\n')}\n`, `${changed.join('\n')}\n`);
    expect(out).toBe(
      '--- a\n+++ b\n@@ -3,7 +3,8 @@\n 3\n 4\n 5\n-6\n+six\n+and a half\n 7\n 8\n 9\n',
    );
    expect(status).toBe(1);
  });

  it('knows where nothing was', async () => {
    expect((await diff('', 'new\n')).out).toBe('--- a\n+++ b\n@@ -0,0 +1 @@\n+new\n');
    expect((await diff('old\n', '')).out).toBe('--- a\n+++ b\n@@ -1 +0,0 @@\n-old\n');
  });

  it('shows as much around it as you want', async () => {
    const [a, b] = ['1\n2\n3\n4\n5\n', '1\n2\nX\n4\n5\n'];
    expect((await diff(a, b, '-U 1')).out).toContain('@@ -2,3 +2,3 @@\n 2\n-3\n+X\n 4\n');
    expect((await diff(a, b, '--context=0')).out).toContain('@@ -3 +3 @@\n-3\n+X\n');
    expect((await diff(a, b, '--brief')).out).toBe('a and b are different\n');
  });

  it('sees a newline that is missing at the end', async () => {
    const { out, status } = await diff('one\ntwo\n', 'one\ntwo');
    expect(out).toContain(' one\n-two\n+two\n\\ No newline at end of file\n');
    expect(status).toBe(1);
  });

  it('compares with standard input', async () => {
    const { out } = await machine.run('diff - /etc/hostname', { input: 'tuna\n' });
    expect(out).toContain('--- -\n+++ /etc/hostname\n');
    expect(out).toContain('-tuna\n+macanux\n');
  });

  it('does not print binary files', async () => {
    const { out, status } = await diff(Uint8Array.of(0, 255), Uint8Array.of(0, 254));
    expect(out).toBe('binary files a and b are different\n');
    expect(status).toBe(1);
  });

  it('has a status of its own for trouble', async () => {
    for (const line of ['diff a', 'diff - -', 'diff welcome.txt nothing', 'diff ~ welcome.txt']) {
      const { status, err } = await machine.run(line);
      expect(status, line).toBe(2);
      expect(err, line).not.toBe('');
    }
  });

  it('is red and green for people', async () => {
    machine.system.fs.writeFile('/home/anjo/a', 'x\n');
    const { out } = await machine.run('diff a /etc/hostname', { tty: {} });
    expect(out).toMatch(/\u001b\[[\d;]*m-x/);
    expect(out).toMatch(/\u001b\[[\d;]*m\+macanux/);
  });
});
