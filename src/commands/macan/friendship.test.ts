import { beforeEach, describe, expect, it } from 'vitest';
import { friendshipLevel } from '../../mascot/needs.ts';
import { visibleWidth } from '../../terminal/layout.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const friendship = async () => (await machine.run('friendship')).out;

const POINTS = [0, 10, 40, 100, 250, 600, 1500];
const at = async (points: number) => {
  const other = await createMachine();
  other.system.macan.change({ friendship: points });
  return (await other.run('friendship')).out;
};

describe('friendship', () => {
  it('has a name and a sentence for every level', async () => {
    const stories = await Promise.all(POINTS.map(at));
    for (const [i, points] of POINTS.entries()) {
      const { level, title } = friendshipLevel(points);
      expect(stories[i]).toContain(`Level ${level} of 7: ${title}`);
    }
    const sentences = stories.map((story) => story.split('\n')[1]);
    expect(new Set(sentences).size).toBe(POINTS.length);
  });

  it('counts what you did together, since the first visit', async () => {
    await machine.run('pet');
    await machine.run('pet');
    await machine.run('feed fish');
    await machine.run('play ball');
    machine.advance(3 * 86_400);
    const story = await friendship();
    expect(story).toContain('Petted 2 times, fed 1 time, played 1 time.');
    expect(story).toContain('Since 9 January 2026, 3 days ago.');
  });

  it('says today on the first day', async () => {
    expect(await friendship()).toContain('Since 9 January 2026, today.');
    expect(await friendship()).toContain('Petted 0 times, fed 0 times, played 0 times.');
  });

  it('gives one hint about the next level, and never its name', async () => {
    const hints = [];
    for (const [i, points] of POINTS.slice(0, -1).entries()) {
      const story = await at(points);
      expect(story).not.toContain(friendshipLevel(POINTS[i + 1]!).title);
      hints.push(/\nNext: \?\?\?\nHint: (.+)\n/.exec(story)?.[1]);
    }
    expect(hints).not.toContain(undefined);
    expect(new Set(hints).size).toBe(hints.length);
  });

  it('has something else to say at the highest level', async () => {
    const story = await at(5000);
    expect(story).toContain('There is nothing above this.');
    expect(story).not.toContain('???');
  });

  it('fits on a phone', async () => {
    for (const points of POINTS) {
      machine.system.macan.change({ friendship: points });
      const { out } = await machine.run('friendship', { tty: { columns: 38 } });
      expect(Math.max(...out.split('\n').map(visibleWidth))).toBeLessThanOrEqual(38);
    }
  });
});
