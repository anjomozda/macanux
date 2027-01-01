import { describe, expect, it } from 'vitest';
import { seededRng } from '../core/random.ts';
import { goWild, type Act } from './wander.ts';

const START: Act = { pose: 'idle', x: 100, facing: 1, duration: 3000 };

describe('going wild', () => {
  const acts = (room: number, count = 200) => {
    const rng = seededRng(9);
    const all = [START];
    for (let i = 0; i < count; i++) all.push(goWild(all.at(-1)!, room, rng));
    return all.slice(1);
  };

  it('is running and rolling, and nothing else', () => {
    expect(new Set(acts(900).map(({ pose }) => pose))).toEqual(new Set(['running', 'rolling']));
  });

  it('stays in the room, looks where he runs, and is fast', () => {
    let { x } = START;
    for (const act of acts(900)) {
      expect(act.x).toBeGreaterThanOrEqual(0);
      expect(act.x).toBeLessThanOrEqual(900);
      if (act.pose === 'running') {
        expect(act.facing).toBe(act.x > x ? 1 : -1);
        expect(Math.abs(act.x - x) / (act.duration / 1000)).toBeGreaterThan(150);
      } else expect(act.x).toBe(x);
      x = act.x;
    }
  });

  it('only rolls where there is no room to run', () => {
    expect(new Set(acts(20).map(({ pose }) => pose))).toEqual(new Set(['rolling']));
  });
});
