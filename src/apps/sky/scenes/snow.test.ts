import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../core/random.ts';
import { create, TURN } from './snow.ts';

const make = (width = 180, height = 120) => create(width, height, seededRng(9));
const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0);

describe('snow', () => {
  it('has uneven ground, and starts without snow on it', () => {
    const sky = make();
    expect(new Set(sky.ground).size).toBeGreaterThan(3);
    expect(sum(sky.pile)).toBe(0);
  });

  it('lands on the pile, and fills the gaps first', () => {
    const sky = make();
    const count = sky.flakes.length;
    for (let i = 0; i < 1200; i++) sky.update(1 / 30, 5);
    expect(sum(sky.pile)).toBeGreaterThan(sky.pile.length);
    expect(sky.flakes).toHaveLength(count);
    expect(sky.flakes.filter(({ y }) => y >= 120)).toEqual([]);

    /** How much snow lies on an average column that is like this compared with its neighbours. */
    const depth = (like: (here: number, beside: number) => boolean) => {
      const found = sky.pile.filter((_, x) =>
        [x - 1, x + 1].every((side) => like(sky.ground[x]!, sky.ground[side] ?? sky.ground[x]!)),
      );
      return sum(found) / found.length;
    };
    expect(depth((here, beside) => here < beside)).toBeGreaterThan(
      depth((here, beside) => here > beside) + 1,
    );
  });

  it.each([
    [180, 400],
    [400, 180],
    [1, 1],
  ])('keeps the pile within its limit on %i x %i, and lets it slide', (width, height) => {
    const sky = make(width, height);
    let highest = 0;
    let slides = 0;
    let before = false;
    for (let i = 0; i < 12_000; i++) {
      sky.update(1 / 10, 9);
      for (const [x, snow] of sky.pile.entries()) {
        highest = Math.max(highest, sky.ground[x]! + snow);
      }
      if (before && !sky.sliding) slides++;
      before = sky.sliding;
    }
    expect(highest).toBeLessThanOrEqual(Math.max(sky.limit, ...sky.ground));
    expect(slides).toBeGreaterThan(0);
  });

  it('has a wind that changes slowly', () => {
    const sky = make();
    const winds = [sky.wind];
    for (let i = 0; i < 900; i++) {
      sky.update(1 / 30, 5);
      winds.push(sky.wind);
    }
    const steps = winds.slice(1).map((wind, index) => Math.abs(wind - winds[index]!));
    expect(Math.max(...steps)).toBeLessThanOrEqual(TURN / 30 + 1e-9);
    expect(Math.max(...winds) - Math.min(...winds)).toBeGreaterThan(5);
  });
});
