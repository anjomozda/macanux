import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATCHES, inFridge } from '../../mascot/fridge.ts';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

const HOME = '/home/anjo';

/** Somebody who presses Enter after `after` milliseconds, or never. */
const angler = (after: number | undefined, line: string | null = '') => {
  const reader = { waiting: false };
  const ask = (_question: string, signal: AbortSignal) =>
    new Promise<string | null>((resolve) => {
      reader.waiting = true;
      const finish = (answer: string | null) => {
        reader.waiting = false;
        resolve(answer);
      };
      signal.addEventListener('abort', () => finish(null));
      if (after !== undefined) setTimeout(() => finish(line), after);
    });
  return { reader, tty: { columns: 38, ask } };
};

/** The smallest luck: the bite comes after two seconds, and it is a sardine. */
const calm = () => createMachine({ rng: () => 0 });

async function cast(machine: Machine, after: number | undefined, line: string | null = '') {
  const { reader, tty } = angler(after, line);
  const running = machine.run('fish', { tty });
  await vi.advanceTimersByTimeAsync(20_000);
  const result = await running;
  return { ...result, out: stripAnsi(result.out), reader };
}

describe('fish', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('catches something when Enter comes right after the bite', async () => {
    const machine = await calm();
    const { out, status } = await cast(machine, 3000);
    expect(status).toBe(0);
    expect(out).toContain('Something bites');
    expect(out).toContain('You caught a sardine.');
    expect(machine.system.fs.readText(`${HOME}/.macan/fridge`)).toBe('sardine\n');
    expect(out.split('\n').filter((text) => text.length > 38)).toEqual([]);
  });

  it('loses it when Enter comes too early', async () => {
    const machine = await calm();
    const { out, status } = await cast(machine, 500);
    expect(status).toBe(1);
    expect(out).toContain('Too early');
    expect(inFridge(machine.system.fs, HOME).size).toBe(0);
  });

  it('loses it when Enter comes too late, and stops waiting for it', async () => {
    const machine = await calm();
    const { out, status, reader } = await cast(machine, undefined);
    expect(status).toBe(1);
    expect(out).toContain('Too late');
    expect(reader.waiting).toBe(false);
    expect(inFridge(machine.system.fs, HOME).size).toBe(0);
  });

  it('waits longer for those who ask', async () => {
    const machine = await calm();
    await machine.run('settings fishing long');
    expect((await cast(machine, 9000)).out).toContain('You caught');
    await machine.run('settings fishing endless');
    expect((await cast(machine, 19_000)).out).toContain('You caught');
  });

  it('packs up on Ctrl+D', async () => {
    const { out, status } = await cast(await calm(), 500, null);
    expect(status).toBe(0);
    expect(out).toContain('pack up');
  });

  it('needs somebody to watch', async () => {
    const machine = await calm();
    expect((await machine.run('fish')).status).toBe(1);
  });

  it('brings mostly fish, some other things, and one legend', () => {
    const total = CATCHES.reduce((sum, item) => sum + item.weight, 0);
    const share = (items: typeof CATCHES) =>
      items.reduce((sum, item) => sum + item.weight, 0) / total;
    expect(share(CATCHES.filter((item) => !item.refused))).toBeGreaterThan(0.7);
    expect(share(CATCHES.filter((item) => item.refused))).toBeGreaterThan(0.1);
    expect(share(CATCHES.filter((item) => item.name === 'leviathan'))).toBeLessThan(0.05);
  });

  it('can be served to the cat, once', async () => {
    const machine = await calm();
    machine.system.macan.change({ hunger: 80 });
    await cast(machine, 3000);
    await cast(machine, 3000);
    expect((await machine.run('feed')).out).toContain('In the fridge: feed sardine (2)');
    expect((await machine.run('feed sardine')).out).toContain('Macan has received a sardine.');
    expect(inFridge(machine.system.fs, HOME).get('sardine')).toBe(1);
    machine.system.macan.change({ hunger: 80 });
    await machine.run('feed sardine');
    expect(await machine.run('feed sardine')).toMatchObject({
      status: 1,
      err: 'There is no sardine in the fridge. Try fish.\n',
    });
  });

  it('keeps the dinner in the fridge when he is full', async () => {
    const machine = await calm();
    await cast(machine, 3000);
    machine.system.macan.change({ hunger: -100 });
    expect((await machine.run('feed sardine')).out).toContain('I am full');
    expect(inFridge(machine.system.fs, HOME).get('sardine')).toBe(1);
  });
});
