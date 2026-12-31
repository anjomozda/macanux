import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

describe('yes', () => {
  it('ends when the pipe behind it closes', async () => {
    const machine = await createMachine();
    expect(await machine.run('yes | head -n 3')).toMatchObject({
      out: 'y\ny\ny\n',
      err: '',
      status: 0,
    });
  });

  it('repeats a text of your own, dashes included', async () => {
    const machine = await createMachine();
    expect((await machine.run('yes -n more tuna | head -n 2')).out).toBe(
      '-n more tuna\n-n more tuna\n',
    );
  });

  it('prints a screen at a time for people, and stops at once with Ctrl+C', async () => {
    const machine = await createMachine();
    const stop = new AbortController();
    const running = machine.run('yes', { signal: stop.signal, tty: { rows: 10 } });
    setTimeout(() => stop.abort(), 30);
    const { out, status } = await running;
    expect(status).toBe(130);
    expect(out).toBe('y\n'.repeat(10));
  });
});
