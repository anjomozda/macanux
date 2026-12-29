import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
let unlocked: string[];
beforeEach(async () => {
  machine = await createMachine();
  unlocked = [];
  machine.system.events.on('achievement', ({ id }) => unlocked.push(id));
});
const times = (id: string) => unlocked.filter((other) => other === id).length;

describe('Plan B', () => {
  it('is for a backup, once', async () => {
    await machine.run('backup ~/before.json');
    await machine.run('backup ~/again.json');
    expect(times('plan-b')).toBe(1);
    expect((await machine.run('achievements')).out).toContain('Plan B');
  });

  it('is not for a backup that did not work, or for reading about it', async () => {
    await machine.run('backup /etc/before.json');
    await machine.run('backup --nonsense');
    expect(times('plan-b')).toBe(0);
  });
});

describe('Clean Paws', () => {
  it('is for emptying a trash that is not empty', async () => {
    await machine.run('trash empty');
    expect(times('clean-paws')).toBe(0);
    await machine.run('rm welcome.txt');
    await machine.run('trash');
    expect(times('clean-paws')).toBe(0);
    await machine.run('trash empty');
    await machine.run('touch a; rm a; trash empty');
    expect(times('clean-paws')).toBe(1);
    expect(machine.system.stats.get('trash.emptied')).toBe(2);
  });
});
