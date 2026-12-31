import { describe, expect, it, vi } from 'vitest';
import { seededRng } from '../../../core/random.ts';
import { themes } from '../../../themes/index.ts';
import type { Frame } from '../types.ts';
import { create, GAP } from './rain.ts';

const make = (width = 180, height = 120) => create(width, height, seededRng(9));

/** Draws once, and tells how often something was painted over the whole sky. */
function washes(sky: ReturnType<typeof make>, still: boolean): number {
  const fillRect = vi.fn();
  const context = {
    fillRect,
    fillStyle: '',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
  const colors = themes[0]!.colors;
  const frame: Frame = { context, width: 180, height: 120, colors, time: 0, speed: 5, still };
  sky.draw(frame);
  return fillRect.mock.calls.filter(([, , wide, high]) => wide === 180 && high === 120).length;
}

describe('rain', () => {
  it('has drops that fall and come back', () => {
    const sky = make();
    const count = sky.drops.length;
    const before = sky.drops.map(({ y }) => y);
    sky.update(1 / 30, 5);
    expect(sky.drops.some(({ y }, i) => y > before[i]!)).toBe(true);
    for (let i = 0; i < 900; i++) sky.update(1 / 30, 5);
    expect(sky.drops).toHaveLength(count);
    expect(sky.drops.filter(({ y }) => y >= 120)).toEqual([]);
  });

  it('splashes where a drop lands, and only for a moment', () => {
    const sky = make();
    for (let i = 0; i < 90; i++) sky.update(1 / 30, 5);
    expect(sky.splashes.length).toBeGreaterThan(0);
    expect(sky.splashes.every(({ age }) => age < 0.25)).toBe(true);
    expect(sky.splashes.length).toBeLessThan(sky.drops.length);
  });

  it('takes turns between heavier and lighter showers', () => {
    const sky = make();
    const falling: number[] = [];
    for (let i = 0; i < 1800; i++) {
      sky.update(1 / 30, 5);
      falling.push(sky.drops.filter((drop) => drop.falling).length / sky.drops.length);
    }
    expect(Math.min(...falling)).toBeLessThan(0.45);
    expect(Math.max(...falling)).toBeGreaterThan(0.7);
  });

  it('waits at least three seconds between two flashes', () => {
    const sky = make();
    const at: number[] = [];
    let before = 0;
    for (let i = 0; i < 9000; i++) {
      sky.update(1 / 30, 9);
      if (sky.flash > before) at.push(i / 30);
      before = sky.flash;
    }
    expect(at.length).toBeGreaterThan(3);
    const pauses = at.slice(1).map((time, i) => time - at[i]!);
    expect(GAP).toBeGreaterThanOrEqual(3);
    expect(Math.min(...pauses)).toBeGreaterThanOrEqual(GAP);
  });

  it('never flashes for those who asked for less motion', () => {
    const sky = make();
    expect(washes(sky, true)).toBe(0);
    while (sky.flash === 0) sky.update(1 / 30, 5);
    expect(washes(sky, false)).toBe(1);
    expect(washes(sky, true)).toBe(0);
  });

  it('manages on a tiny screen', () => {
    const sky = create(1, 1, seededRng(1));
    for (let i = 0; i < 300; i++) sky.update(1 / 10, 9);
    expect(sky.drops).toHaveLength(1);
  });
});
