import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../core/random.ts';
import { create } from './fire.ts';

const make = (width = 180, height = 120) => create(width, height, seededRng(9));
type Fire = ReturnType<typeof make>;

const run = (fire: Fire, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) fire.update(1 / 30, 5);
};
const total = (fire: Fire) => fire.heat.reduce((all, value) => all + value, 0);

describe('fire', () => {
  it('moves heat only upwards, and cools it on the way', () => {
    const fire = make();
    run(fire, 3);
    const { columns, rows } = fire;
    for (let i = 0; i < 30; i++) {
      const before = fire.heat.slice();
      fire.update(1 / 30, 1);
      for (let y = 0; y < rows - 1; y++) {
        // At speed 1 there is never more than one step at a time.
        for (let x = 0; x < columns; x++) {
          const below = [x - 1, x, x + 1]
            .filter((side) => side >= 0 && side < columns)
            .map((side) => before[(y + 1) * columns + side]!);
          const value = fire.heat[y * columns + x]!;
          expect(value === before[y * columns + x] || value <= Math.max(...below)).toBe(true);
        }
      }
    }
    const row = (y: number) => fire.heat.slice(y * columns, (y + 1) * columns);
    const mean = (y: number) => row(y).reduce((all, value) => all + value, 0) / columns;
    expect(mean(rows - 1)).toBeGreaterThan(mean(Math.floor(rows / 2)));
    expect(mean(Math.floor(rows / 2))).toBeGreaterThan(mean(0));
  });

  it('flares up when it is fed, and settles down again', () => {
    const calm = make();
    const fed = make();
    run(calm, 3);
    run(fed, 3);
    let more = 0;
    for (let i = 0; i < 30; i++) {
      fed.feed();
      calm.update(1 / 30, 5);
      fed.update(1 / 30, 5);
      more += total(fed) - total(calm);
    }
    expect(more / 30).toBeGreaterThan(total(calm) * 0.15);
    run(fed, 2);
    expect(fed.flare).toBe(0);
    run(fed, 4);
    run(calm, 6);
    expect(total(fed) / total(calm)).toBeCloseTo(1, 0);
  });

  it.each([
    [180, 400],
    [700, 450],
    [1, 1],
  ])('dies slowly on %i x %i', (width, height) => {
    const fire = make(width, height);
    run(fire, 3);
    expect(fire.done()).toBe(false);
    fire.quench();
    fire.feed();
    expect(fire.flare).toBe(0);
    run(fire, 0.2);
    expect(fire.done()).toBe(false);
    expect(fire.sparks.length).toBeGreaterThan(0);
    run(fire, 6);
    expect(fire.done()).toBe(true);
  });
});
