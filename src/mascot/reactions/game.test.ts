import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const play = (score: number, record = false) =>
  machine.system.events.emit('game', { id: 'snake', score, record });

describe('Macan and your scores', () => {
  it('has something to say about every record, and never the same thing twice in a row', () => {
    for (let i = 0; i < 6; i++) {
      play(10 + i, true);
      machine.advance(5);
    }
    expect(machine.said).toHaveLength(6);
    for (const [i, line] of machine.said.entries()) expect(line).not.toBe(machine.said[i - 1]);
  });

  it('comments on a score of zero, but not every time', () => {
    play(0);
    expect(machine.said).toHaveLength(1);
    machine.advance(10);
    play(0);
    expect(machine.said).toHaveLength(1);
  });

  it('does not comment on every ordinary game', () => {
    for (let i = 0; i < 4; i++) play(7);
    expect(machine.said.length).toBeLessThanOrEqual(1);
  });

  it('notices somebody who cannot stop', async () => {
    machine = await createMachine({ rng: () => 0.99 });
    for (let i = 0; i < 4; i++) {
      play(7);
      machine.advance(60);
    }
    expect(machine.said).toEqual([]);
    play(7);
    expect(machine.said.at(-1)).toMatch(/rounds|ten minutes/);
  });
});
