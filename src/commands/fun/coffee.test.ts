import { afterEach, describe, expect, it, vi } from 'vitest';
import { plain, stripAnsi } from '../../terminal/ansi.ts';
import { visibleWidth } from '../../terminal/layout.ts';
import { createMachine } from '../../testing/machine.ts';
import { drawCup } from './coffee.ts';

const calm = () => 0.5;
afterEach(() => void vi.useRealTimers());

describe('coffee', () => {
  it('serves only the finished cup in a pipe', async () => {
    const machine = await createMachine({ rng: calm });
    const { out, status } = await machine.run('coffee');
    expect(out).toBe(`${drawCup(plain).join('\n')}\n`);
    expect(status).toBe(0);
  });

  it('fills the cup while somebody is watching', async () => {
    vi.useFakeTimers();
    const machine = await createMachine({ rng: calm });
    const frames: string[] = [];
    const live = () => ({ update: (text: string) => frames.push(stripAnsi(text)), done: () => {} });
    const running = machine.run('coffee', { tty: { live } });
    await vi.runAllTimersAsync();
    await running;
    const levels = frames.map((frame) => frame.split('▒').length - 1);
    expect(levels[0]).toBe(0);
    expect(levels.at(-1)).toBe(40);
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
    expect(new Set(frames.map((frame) => frame.split('\n').length)).size).toBe(1);
  });

  it('stops brewing at Ctrl+C, and stands still when asked to', async () => {
    const machine = await createMachine({ rng: calm });
    const stop = new AbortController();
    const running = machine.run('coffee', { tty: {}, signal: stop.signal });
    stop.abort();
    expect((await running).status).toBe(130);
    await machine.run('settings motion reduced');
    const update = vi.fn();
    const { out } = await machine.run('coffee', {
      tty: { live: () => ({ update, done: update }) },
    });
    expect(update).not.toHaveBeenCalled();
    expect(stripAnsi(out)).toContain('▒');
  });

  it('is sometimes a teapot', async () => {
    const machine = await createMachine({ rng: () => 0.01 });
    const { out, status } = await machine.run('coffee');
    expect(out).toMatch(/418: I'm a teapot/);
    expect(status).toBe(0);
    for (const line of out.split('\n')) expect(visibleWidth(line)).toBeLessThanOrEqual(52);
  });

  it('worries the cat after three cups in an hour', async () => {
    const machine = await createMachine({ rng: calm });
    await machine.run('coffee');
    await machine.run('coffee');
    expect(machine.said).toEqual([]);
    await machine.run('coffee');
    expect(machine.said.at(-1)).toMatch(/Three cups/);
    machine.advance(7200);
    await machine.run('coffee');
    expect(machine.said).toHaveLength(1);
  });
});
