import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../core/random.ts';
import { create, FAR, NEAR, type Star } from './stars.ts';

const make = (width = 480, height = 270) => create(width, height, seededRng(9));

describe('stars', () => {
  it('come closer, and are replaced by new ones far away', () => {
    const sky = make();
    let replaced = 0;
    let wrong = 0;
    for (let i = 0; i < 600; i++) {
      const before = sky.stars.map((star) => ({ star, z: star.z }));
      sky.update(1 / 60, 5);
      for (const [index, star] of sky.stars.entries()) {
        const isNew = star !== before[index]!.star;
        if (isNew) replaced++;
        if (isNew ? star.z < FAR / 2 : star.z >= before[index]!.z) wrong++;
      }
    }
    expect(replaced).toBeGreaterThan(sky.stars.length);
    expect(wrong).toBe(0);
  });

  it.each([
    [480, 270],
    [180, 400],
    [1, 1],
  ])('never leave their limits on %i x %i', (width, height) => {
    const sky = make(width, height);
    const count = sky.stars.length;
    const outside = (star: Star) => {
      const { x, y } = sky.project(star);
      return star.z < NEAR || star.z > FAR || x < 0 || x >= width || y < 0 || y >= height;
    };
    expect(sky.stars.filter(outside)).toEqual([]);
    for (let i = 0; i < 400; i++) {
      // Also after a hiccup of the browser.
      sky.update(i % 50 === 0 ? 0.5 : 1 / 60, 9);
      expect(sky.stars.filter(outside)).toEqual([]);
    }
    expect(sky.stars).toHaveLength(count);
  });

  it('move away from the centre', () => {
    const sky = make();
    const distance = (star: Star) => {
      const { x, y } = sky.project(star);
      return Math.hypot(x - 240, y - 135);
    };
    const before = sky.stars.map((star) => ({ star, distance: distance(star) }));
    sky.update(1 / 10, 5);
    const same = before.filter(({ star }, index) => sky.stars[index] === star);
    expect(same.length).toBeGreaterThan(before.length / 2);
    // Places are whole pixels, so they may be off by one.
    expect(same.filter((old) => distance(old.star) < old.distance - 1.5)).toEqual([]);
  });

  it('fly faster when somebody is in a hurry', () => {
    const way = (speed: number) => {
      const sky = make();
      const star = sky.stars.reduce((far, other) => (other.z > far.z ? other : far));
      const { z } = star;
      sky.update(1 / 60, speed);
      return z - star.z;
    };
    expect(way(9)).toBeCloseTo(9 * way(1));
  });

  it('stand still and twinkle slowly when less motion is asked for', () => {
    const sky = make();
    const lights = Array.from({ length: 50 }, (_, tenth) => sky.twinkle(sky.stars[0]!, tenth / 10));
    expect(new Set(lights).size).toBeGreaterThan(10);
    expect(Math.min(...lights)).toBeGreaterThan(0);
    expect(Math.max(...lights)).toBeLessThanOrEqual(1);
    const steps = lights.slice(1).map((light, index) => Math.abs(light - lights[index]!));
    expect(Math.max(...steps)).toBeLessThan(0.12);
  });
});
