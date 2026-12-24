import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
afterEach(() => void vi.useRealTimers());

const live = () => {
  const lines: string[] = [];
  let done = 0;
  const tty = {
    live: () => ({ update: (text: string) => lines.push(stripAnsi(text)), done: () => done++ }),
  };
  return { lines, tty, finished: () => done };
};

describe('purr', () => {
  it('is short in a pipe', async () => {
    expect(await machine.run('purr')).toMatchObject({ out: 'prrr\n', status: 0 });
  });

  it('says why when he is not in the mood', async () => {
    machine.system.macan.change({ hunger: 60 });
    expect(await machine.run('purr')).toMatchObject({ status: 1 });
    expect((await machine.run('purr')).out).toContain('feed fish');
    machine.system.macan.change({ hunger: -100, happiness: -100 });
    expect((await machine.run('purr')).out).toContain('Try: pet');
    for (let i = 0; i < 7; i++) await machine.run('pet');
    expect((await machine.run('purr')).out).toContain('You know what you did');
  });

  it('breathes in and out until he has had enough', async () => {
    vi.useFakeTimers();
    const screen = live();
    const running = machine.run('purr', { tty: screen.tty });
    await vi.runAllTimersAsync();
    expect((await running).status).toBe(0);
    const lengths = screen.lines.slice(0, 14).map((line) => line.length);
    expect(Math.max(...lengths)).toBe(lengths[7]);
    expect(lengths[0]).toBeLessThan(lengths[7]!);
    expect(screen.lines.at(-1)).toBe('Enough.');
    expect(screen.finished()).toBe(1);
  });

  it('stops at once when somebody presses Ctrl+C', async () => {
    const screen = live();
    const stop = new AbortController();
    const running = machine.run('purr', { tty: screen.tty, signal: stop.signal });
    await vi.waitFor(() => expect(screen.lines.length).toBeGreaterThan(0));
    stop.abort();
    expect((await running).status).toBe(130);
    await vi.waitFor(() => expect(screen.finished()).toBe(1));
  });

  it('does not move when less motion is asked for', async () => {
    await machine.run('settings motion reduced');
    const screen = live();
    const { out } = await machine.run('purr', { tty: screen.tty });
    expect(stripAnsi(out)).toMatch(/^pr{24}\n$/);
    expect(screen.lines).toEqual([]);
  });
});
