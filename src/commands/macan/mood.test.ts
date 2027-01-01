import { beforeEach, describe, expect, it } from 'vitest';
import { newMemory, type Mood } from '../../mascot/needs.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { EXPLANATIONS } from './mood.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});

const LEVELS = [0, 25, 45, 55, 65, 90, 100];
const memories = LEVELS.flatMap((energy) =>
  LEVELS.flatMap((hunger) =>
    LEVELS.map((happiness) => ({
      ...newMemory(0),
      energy,
      hunger,
      happiness,
      friendship: energy * 2,
    })),
  ),
);

describe('mood', () => {
  it('has its own explanation for every mood, and a hint that is a command', () => {
    const texts = Object.values(EXPLANATIONS).flatMap(({ why, hint }) => {
      for (const line of new Set(memories.map(hint))) {
        expect(machine.system.commands.get(line.split(' ')[0]!), line).toBeDefined();
      }
      return [...new Set(memories.map(why))];
    });
    for (const text of texts) expect(text).toMatch(/^Macan is [^\d]*\.$/);
    expect(new Set(texts).size).toBe(texts.length);
  });

  const macan = () => machine.system.macan;
  it.each<[Mood, () => void]>([
    ['content', () => {}],
    ['napping', () => macan().sleep(true)],
    ['hungry', () => macan().change({ hunger: 60 })],
    ['sleepy', () => macan().change({ energy: -60 })],
    ['purring', () => macan().change({ happiness: 40 })],
    ['bored', () => macan().change({ happiness: -40 })],
    ['wild', () => void macan().catnip({})],
    [
      'annoyed',
      () => {
        while (macan().pet()) machine.system.events.emit('attention', { kind: 'pet' });
      },
    ],
  ])('explains why he is %s', async (mood, prepare) => {
    prepare();
    expect((await machine.run('mood --short')).out).toBe(`${mood}\n`);
    const [why, hint, ...rest] = (await machine.run('mood')).out.trimEnd().split('\n');
    expect(why).toBe(EXPLANATIONS[mood].why(machine.system.macan.memory));
    expect(hint).toMatch(/^Try: [a-z]/);
    expect(rest).toEqual([]);
  });
});
