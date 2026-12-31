import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryStorage } from '../storage/index.ts';
import { createMachine, type Machine } from '../testing/machine.ts';

let machine: Machine;
let storage: MemoryStorage;
beforeEach(async () => {
  vi.useFakeTimers();
  storage = new MemoryStorage();
  machine = await createMachine({ storage });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Both clocks: the one of the machine, and the one of the browser that calls us back. */
function pass(seconds: number, on = machine): void {
  on.advance(seconds);
  vi.advanceTimersByTime(seconds * 1000);
}
const heard = (on = machine) =>
  on.system.notices.recent.map(({ title, text }) => `${title}: ${text}`);
/** Closes the page and opens it again after a while. */
async function returnAfter(seconds: number): Promise<Machine> {
  await machine.system.flush();
  vi.clearAllTimers();
  return createMachine({ storage, now: machine.system.now() + seconds * 1000 });
}

describe('timers', () => {
  it('call when they end, not before, and once', () => {
    machine.system.timers.start(600, 'tea');
    pass(599);
    expect(heard()).toEqual([]);
    pass(1);
    expect(heard()).toEqual(['Timer: tea']);
    expect(machine.system.timers.running).toEqual([]);
    pass(3600);
    expect(heard()).toHaveLength(1);
  });

  it('have a number each, and come in the order in which they end', () => {
    const { timers } = machine.system;
    timers.start(600, 'tea');
    timers.start(60, 'eggs');
    timers.start(90);
    expect(timers.running.map(({ id, label }) => [id, label])).toEqual([
      [2, 'eggs'],
      [3, ''],
      [1, 'tea'],
    ]);
    pass(60);
    pass(30);
    expect(heard()).toEqual(['Timer: eggs', 'Timer: 1m 30s are over']);
    expect(timers.start(5).id, 'a number that is in use is not given away').toBe(2);
  });

  it('can be cancelled', () => {
    const { timers } = machine.system;
    timers.start(60, 'tea');
    expect(timers.cancel(1)?.label).toBe('tea');
    expect(timers.cancel(1)).toBeUndefined();
    pass(120);
    expect(heard()).toEqual([]);
  });

  it('go on after the page was closed', async () => {
    machine.system.timers.start(600, 'tea');
    pass(100);
    const later = await returnAfter(200);
    expect(heard(later)).toEqual([]);
    expect(later.system.timers.running).toHaveLength(1);
    pass(299, later);
    expect(heard(later)).toEqual([]);
    pass(1, later);
    expect(heard(later)).toEqual(['Timer: tea']);
  });

  it('that ended while the page was closed are reported at the next start', async () => {
    const { timers } = machine.system;
    timers.start(600, 'tea');
    timers.start(300);
    timers.start(90_000, 'cake');
    const later = await returnAfter(7200);
    expect(heard(later)).toEqual(['Timer: 5m are over, since 12:05', 'Timer: tea, since 12:10']);
    machine = later;
    const muchLater = await returnAfter(3 * 86_400);
    expect(heard(muchLater).slice(2)).toEqual(['Timer: cake, since 10 Jan 13:00']);
    machine = muchLater;
    expect(heard(await returnAfter(60))).toHaveLength(3);
  });

  it('wait for the machine when it is switched off', async () => {
    machine.system.timers.start(60, 'tea');
    await machine.system.shutdown();
    pass(120);
    expect(heard()).toEqual([]);
    machine.system.wake();
    expect(heard()).toEqual([]);
    machine.system.ready();
    expect(heard()).toEqual(['Timer: tea']);
  });

  it('notice soon when the computer itself was asleep', () => {
    machine.system.timers.start(600, 'tea');
    machine.advance(3600);
    vi.advanceTimersByTime(30_000);
    expect(heard()).toEqual(['Timer: tea, since 12:10']);
  });

  it('survive nonsense in the storage', async () => {
    const good = { id: 4, end: machine.system.now() + 5000, seconds: 5, label: 'fish' };
    const saved = [null, 7, { id: 'x' }, { ...good, end: 'soon' }, good];
    await storage.write('kv', { put: [['timers', saved]] });
    expect((await createMachine({ storage })).system.timers.running).toEqual([good]);
  });
});
