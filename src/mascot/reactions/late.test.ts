import { describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

const at = (month: number, day: number, hour: number) =>
  createMachine({ now: new Date(2026, month - 1, day, hour).getTime() });

/** Runs a command every so many minutes, and returns what he has said. */
async function work(machine: Machine, times: number, minutes: number): Promise<string[]> {
  for (let i = 0; i < times; i++) {
    await machine.run('echo still here');
    machine.advance(minutes * 60);
  }
  return machine.said;
}

const LATE = /night shift|very late|Both of us/;

describe('late at night', () => {
  it.each([1, 4])('he notices at %i', async (hour) => {
    const said = await work(await at(1, 9, hour), 1, 0);
    expect(said).toEqual([expect.stringMatching(LATE)]);
  });

  it.each([0, 5, 6, 12, 23])('he says nothing at %i', async (hour) => {
    expect(await work(await at(1, 9, hour), 3, 0)).toEqual([]);
  });

  it('says it twice in one night, and not one time more', async () => {
    const machine = await at(1, 9, 1);
    expect(await work(machine, 3, 1)).toHaveLength(1);
    const said = await work(machine, 6, 35);
    expect(said).toHaveLength(2);
    expect(said[0]).not.toBe(said[1]);
    machine.advance(21 * 3600);
    expect(await work(machine, 1, 0)).toHaveLength(3);
  });

  it('pretends in the morning that nothing happened', async () => {
    const machine = await at(1, 9, 4);
    await work(machine, 1, 0);
    machine.advance(3 * 3600);
    expect(await work(machine, 3, 40)).toHaveLength(1);
  });

  it.each([6, 8])('mentions the birds in summer, month %i', async (month) => {
    expect((await work(await at(month, 15, 3), 1, 0))[0]).toMatch(/birds/);
  });

  it('keeps it to himself when asked to, or when he is busy being a cat', async () => {
    const quiet = await at(1, 9, 3);
    await quiet.run('settings voice quiet');
    expect(await work(quiet, 3, 40)).toEqual([]);
    const asleep = await at(1, 9, 3);
    asleep.system.macan.sleep(true);
    expect(await work(asleep, 3, 40)).toEqual([]);
  });

  it('does not tell anybody what to do', async () => {
    const lines = new Set<string>();
    for (const month of [1, 7]) {
      const machine = await at(month, 1, 1);
      for (let night = 0; night < 8; night++) {
        for (const line of await work(machine, 2, 40)) lines.add(line);
        machine.advance(24 * 3600 - 80 * 60);
      }
    }
    expect(lines.size).toBeGreaterThan(3);
    expect([...lines].filter((line) => /bed|should|go to|rest|!/i.test(line))).toEqual([]);
  });
});
