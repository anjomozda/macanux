import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});

describe('calc', () => {
  it('needs no quotes, although stars mean files everywhere else', async () => {
    expect((await machine.run('calc 2 * (3 + 4)')).out).toBe('14\n');
    expect((await machine.run('calc 2*3')).out).toBe('6\n');
    expect((await machine.run('n=5; calc $n * $n')).out).toBe('25\n');
    expect((await machine.run('echo *.txt')).out).toBe('welcome.txt\n');
  });

  it('takes a minus for a minus and not for an option', async () => {
    expect((await machine.run('calc -5 + 3')).out).toBe('-2\n');
    expect((await machine.run('calc 5 -3')).out).toBe('2\n');
  });

  it('works out every line that comes through a pipe', async () => {
    const { out, err, status } = await machine.run('calc', { input: '1+1\n\n2+\n3*3\n' });
    expect(out).toBe('2\n9\n');
    expect(err).toContain('something is missing at the end');
    expect(status).toBe(1);
  });

  it('points at the mistake', async () => {
    const { err, status } = await machine.run('calc 2 + * 3');
    expect(err).toBe('calc: a number is missing here\n  2 + * 3\n      ^\n');
    expect(status).toBe(1);
  });

  it('never runs what somebody types', async () => {
    for (const attack of ['alert(1)', 'constructor', '__proto__', 'globalThis.x=1', 'toString()']) {
      expect((await machine.run(`calc "${attack}"`)).status).toBe(1);
    }
  });
});
