import { beforeEach, describe, expect, it } from 'vitest';
import type { Permission } from '../../core/host.ts';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

const withAnswer = (answer: Permission) => {
  let permission: Permission = answer === 'missing' ? 'missing' : 'default';
  return createMachine({
    host: {
      notifications: {
        permission: () => permission,
        ask: async () => (permission = answer),
        show: () => {},
      },
    },
  });
};

describe('notify', () => {
  let machine: Machine;
  let notices: string[];
  beforeEach(async () => {
    machine = await createMachine();
    notices = [];
    machine.system.events.on('notice', ({ text }) => notices.push(text));
  });

  it('sends its words, or what comes through a pipe', async () => {
    expect(await machine.run('notify the tea   "is ready"')).toEqual({
      out: '',
      err: '',
      status: 0,
    });
    await machine.run('echo "one   two" | notify');
    expect(notices[0]).toBe('the tea is ready');
    expect(notices.at(-1)).toBe('one two');
  });

  it('has nothing to say without words', async () => {
    expect(await machine.run('notify')).toMatchObject({ status: 2 });
    expect(await machine.run('notify "  "')).toMatchObject({ status: 2 });
    expect(await machine.run('notify', { tty: {} })).toMatchObject({ status: 2 });
    expect(notices).toEqual([]);
  });

  it('cuts very long messages', async () => {
    await machine.run(`notify ${'word '.repeat(100)}`);
    expect(notices[0]!.length).toBeLessThanOrEqual(200);
    expect(notices[0]).toMatch(/word\.\.\.$/);
  });

  it('lists the last messages, the newest at the end', async () => {
    expect((await machine.run('notify --list')).out).toBe('Nobody has called for you.\n');
    await machine.run('notify one');
    machine.advance(3600);
    machine.system.notices.send('two', 'Timer');
    expect((await machine.run('notify --list')).out).toBe(
      '09 Jan 12:00  one\n09 Jan 13:00  Timer: two\n',
    );
    machine.system.notices.send('a message with more words than fit on a phone');
    const { out } = await machine.run('notify -l', { tty: { columns: 36 } });
    const lines = stripAnsi(out).split('\n');
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(36);
  });

  it('asks the browser with --allow, and says what came out', async () => {
    const yes = await (await withAnswer('granted')).run('notify --allow');
    expect(yes).toMatchObject({ status: 0, out: expect.stringMatching(/call you/) as string });
    const no = await (await withAnswer('denied')).run('notify --allow');
    expect(no).toMatchObject({ status: 1, err: expect.stringMatching(/corner/) as string });
    const later = await (await withAnswer('default')).run('notify --allow');
    expect(later).toMatchObject({ status: 1, err: expect.stringMatching(/no answer/) as string });
    const never = await (await withAnswer('missing')).run('notify --allow');
    expect(never).toMatchObject({ status: 1, err: expect.stringMatching(/no notif/) as string });
  });
});
