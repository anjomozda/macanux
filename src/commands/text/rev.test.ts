import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

describe('rev', () => {
  it('turns lines around and keeps their order', async () => {
    const machine = await createMachine();
    expect((await machine.run('rev', { input: 'abc\n\n12 34\n' })).out).toBe('cba\n\n43 21\n');
    await machine.run('echo one > a; echo two > b');
    expect((await machine.run('rev a b')).out).toBe('eno\nowt\n');
    expect((await machine.run('rev nowhere')).status).toBe(1);
  });

  it('does not take letters apart', async () => {
    const machine = await createMachine();
    const cat = '\u{1f408}\u200d⬛';
    const accent = 'c\u030c';
    expect((await machine.run('rev', { input: `a${cat}${accent}b\n` })).out).toBe(
      `b${accent}${cat}a\n`,
    );
  });
});
