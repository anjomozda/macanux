import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

describe('tac', () => {
  it('turns lines around, file by file', async () => {
    const machine = await createMachine();
    await machine.run('echo -e "1\\n2\\n3" > a; echo -e "x\\ny" > b');
    expect((await machine.run('tac a')).out).toBe('3\n2\n1\n');
    expect((await machine.run('tac a b')).out).toBe('3\n2\n1\ny\nx\n');
    expect((await machine.run('tac', { input: 'one\ntwo\n' })).out).toBe('two\none\n');
  });

  it('does not glue lines together when the last newline is missing', async () => {
    const machine = await createMachine();
    expect((await machine.run('tac', { input: 'one\ntwo' })).out).toBe('two\none\n');
    expect((await machine.run('tac', { input: 'one\n\ntwo\n' })).out).toBe('two\n\none\n');
    expect((await machine.run('tac', { input: '' })).out).toBe('');
  });

  it('goes on after a file that is not there', async () => {
    const machine = await createMachine();
    const { out, err, status } = await machine.run('tac nowhere /etc/hostname');
    expect(out).toBe('macanux\n');
    expect(err).toMatch(/^tac: nowhere: No such file/);
    expect(status).toBe(1);
  });
});
