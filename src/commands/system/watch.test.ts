import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let hidden: boolean;
let machine: Machine;
beforeEach(async () => {
  hidden = false;
  machine = await createMachine({ host: { hidden: () => hidden } });
});
afterEach(() => void vi.useRealTimers());

/** Starts a line in front of a screen that remembers every update. */
function start(line: string, columns = 38) {
  vi.useFakeTimers();
  const screens: string[] = [];
  let done = 0;
  const stop = new AbortController();
  const running = machine.run(line, {
    signal: stop.signal,
    tty: {
      columns,
      live: () => ({ update: (text: string) => screens.push(text), done: () => done++ }),
    },
  });
  /** Moves both clocks, the one of the machine and the one of the timers. */
  const pass = async (seconds: number) => {
    machine.advance(seconds);
    await vi.advanceTimersByTimeAsync(200);
  };
  const end = async () => {
    stop.abort();
    const result = await running;
    await vi.advanceTimersByTimeAsync(0);
    return result;
  };
  return { screens, pass, end, finished: () => done };
}

const plain = (screen: string | undefined) => stripAnsi(screen ?? '').split('\n');
const marked = (screen: string | undefined) =>
  [...(screen ?? '').matchAll(/\u001b\[7m(.)\u001b\[27m/g)].map((match) => match[1]).join('');

describe('watch', () => {
  it('runs again after the interval, with the time of the last run', async () => {
    const watch = start('watch -n 5 date +%S');
    await vi.advanceTimersByTimeAsync(0);
    expect(plain(watch.screens[0])).toEqual([
      expect.stringMatching(/^Every 5s: date \+%S +12:00:00$/),
      '00',
    ]);
    expect(plain(watch.screens[0])[0]).toHaveLength(38);
    await watch.pass(4);
    expect(watch.screens).toHaveLength(1);
    await watch.pass(1);
    await watch.pass(5);
    expect(watch.screens.map((screen) => plain(screen)[1])).toEqual(['00', '05', '10']);
    expect((await watch.end()).status).toBe(130);
    expect(watch.finished()).toBe(1);
  });

  it('marks what has changed, and only when asked to', async () => {
    const watch = start('watch --differences -n 1 "date +at:%S"');
    await vi.advanceTimersByTimeAsync(0);
    expect(marked(watch.screens[0])).toBe('');
    await watch.pass(12);
    expect(plain(watch.screens[1])[1]).toBe('at:12');
    expect(marked(watch.screens[1])).toBe('12');
    await watch.pass(1);
    expect(marked(watch.screens[2])).toBe('3');
    await watch.end();

    const without = start('watch -n 1 date +%S');
    await vi.advanceTimersByTimeAsync(0);
    await without.pass(7);
    expect(marked(without.screens[1])).toBe('');
    await without.end();
  });

  it('waits while the tab is hidden, and runs at once when it is back', async () => {
    const watch = start('watch -n 2 date +%S');
    await vi.advanceTimersByTimeAsync(0);
    hidden = true;
    await watch.pass(30);
    expect(watch.screens).toHaveLength(1);
    hidden = false;
    await vi.advanceTimersByTimeAsync(200);
    expect(plain(watch.screens[1])[1]).toBe('30');
    await watch.end();
  });

  it('goes on when the command fails, and says so', async () => {
    const watch = start('watch -n 1 cat nothing');
    await vi.advanceTimersByTimeAsync(0);
    await watch.pass(1);
    expect(watch.screens).toHaveLength(2);
    expect(plain(watch.screens[1]).slice(1)).toEqual([
      'cat: nothing: No such file or directory',
      'It ended with status 1.',
    ]);
    await watch.end();
  });

  it('keeps long output and a long command on the screen', async () => {
    const watch = start('watch "seq 40 | cat | cat | cat | cat | cat | cat"', 38);
    await vi.advanceTimersByTimeAsync(0);
    const lines = plain(watch.screens[0]);
    expect(lines[0]).toHaveLength(38);
    expect(lines[0]).toContain('…');
    expect(lines).toHaveLength(22);
    expect(lines.at(-1)).toBe('… and 20 more');
    await watch.end();
  });

  it('shows the beginning of a command that would never end', async () => {
    const watch = start('watch -n 1 yes');
    await vi.runOnlyPendingTimersAsync();
    await vi.waitFor(async () => {
      await vi.advanceTimersByTimeAsync(100);
      expect(watch.screens).not.toHaveLength(0);
    });
    const lines = plain(watch.screens[0]);
    expect(lines[1]).toBe('y');
    expect(lines.at(-1)).toMatch(/^… and \d+ more$/);
    await watch.end();
  });

  it('runs once when nobody is watching', async () => {
    expect(await machine.run('watch -n 5 echo hello | cat')).toMatchObject({
      out: 'hello\n',
      status: 0,
    });
    expect((await machine.run('watch false')).status).toBe(1);
    expect((await machine.run('watch cd /; pwd')).out).toBe('/home/anjo\n');
    expect(machine.system.stats.get('command.echo')).toBe(0);
  });

  it('explains what it does not understand', async () => {
    for (const line of ['watch', 'watch -n soon df', 'watch -n 0 df', 'watch -x df']) {
      expect(await machine.run(line), line).toMatchObject({ status: 2, out: '' });
    }
    expect((await machine.run('watch -n 0 df')).err).toContain('at least 0.1');
  });
});
