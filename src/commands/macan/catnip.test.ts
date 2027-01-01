import { beforeEach, describe, expect, it } from 'vitest';
import { CATNIP_LINES } from '../../mascot/catnip.ts';
import { MemoryStorage } from '../../storage/index.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const macan = () => machine.system.macan;
/** Time passes, and somebody looks at him every second. */
const wait = (seconds: number) => {
  for (let i = 0; i < seconds; i++) {
    machine.advance(1);
    macan().tick();
  }
};

describe('catnip', () => {
  it('makes him happy and tired', async () => {
    const before = macan().memory;
    const { out, status } = await machine.run('catnip');
    expect(status).toBe(0);
    expect(out).toContain('Happiness +15');
    expect(macan().memory.happiness).toBe(before.happiness + 15);
    expect(macan().memory.energy).toBeLessThan(before.energy);
    expect(macan().mood).toBe('wild');
    expect((await machine.run('mood --short')).out).toBe('wild\n');
  });

  it('ends by itself after a minute, and then he sleeps, whoever is typing', async () => {
    await machine.run('catnip');
    wait(59);
    expect(macan().mood).toBe('wild');
    wait(1);
    expect(macan().mood).toBe('napping');
    macan().stir();
    expect(macan().mood).toBe('napping');
    await machine.run('wake');
    expect(macan().mood).not.toBe('napping');
    wait(5);
    expect(macan().mood, 'he crashes only once').not.toBe('napping');
  });

  it('goes on after a reload, and ends there as well', async () => {
    const storage = new MemoryStorage();
    machine = await createMachine({ storage });
    await machine.run('catnip');
    await machine.system.flush();
    const now = machine.system.now();

    machine = await createMachine({ storage, now: now + 40_000 });
    expect(macan().mood).toBe('wild');
    wait(20);
    expect(macan().mood).toBe('napping');

    machine = await createMachine({ storage, now: now + 90_000 });
    expect(['wild', 'napping']).not.toContain(macan().mood);
  });

  it('talks nonsense meanwhile, short and loud, whatever happens', async () => {
    for (const line of CATNIP_LINES) {
      expect(line).toBe(line.toUpperCase());
      expect(line.length, line).toBeLessThanOrEqual(30);
    }
    const quoted = async (command: string) =>
      /Macan: "(.*)"/.exec((await machine.run(command)).out)?.[1];
    expect(CATNIP_LINES).not.toContain(await quoted('pet'));
    expect(CATNIP_LINES).toContain(await quoted('catnip'));
    expect(CATNIP_LINES).toContain(await quoted('pet'));
    machine.said.length = 0;
    machine.system.events.emit('unknown', { name: 'catnap' });
    machine.system.events.emit('boot', { first: false, away: 0 });
    wait(50);
    expect(machine.said.length).toBeGreaterThan(3);
    for (const line of machine.said) expect(CATNIP_LINES).toContain(line);
  });

  it('keeps his nonsense to himself when he should be quiet', async () => {
    await machine.run('settings voice quiet');
    await machine.run('catnip');
    machine.said.length = 0;
    wait(70);
    expect(machine.said).toEqual([]);
    expect(macan().mood).toBe('napping');
  });

  it('does not listen while it lasts', async () => {
    await machine.run('catnip');
    macan().strike('typing', 5);
    expect(macan().body.get().pose).toBeUndefined();
  });

  it('is limited to two portions in an hour', async () => {
    expect((await machine.run('catnip')).status).toBe(0);
    machine.advance(20 * 60);
    expect((await machine.run('catnip')).status).toBe(0);
    machine.advance(10 * 60);
    const { happiness } = macan().memory;
    const refused = await machine.run('catnip');
    expect(refused.status).toBe(1);
    expect(refused.out).toMatch(/for his own good/);
    expect(refused.out).toMatch(/30 ?m/);
    expect(macan().mood).not.toBe('wild');
    expect(macan().memory.happiness).toBe(happiness);

    machine.advance(31 * 60);
    expect((await machine.run('catnip')).status).toBe(0);
    expect((await machine.run('catnip')).status, 'the second one was 41 minutes ago').toBe(1);
  });

  it('is a good reason to wake up', async () => {
    await machine.run('nap');
    await machine.run('catnip');
    expect(macan().mood).toBe('wild');
  });
});
