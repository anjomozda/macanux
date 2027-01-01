import { randomInt, type Rng } from '../core/random.ts';
import type { Pose } from './types.ts';

/** What he does when nobody tells him what to do. */
export interface Act {
  pose: Pose;
  /** Where he is afterwards, in pixels from the left. */
  x: number;
  facing: 1 | -1;
  /** Milliseconds. */
  duration: number;
}

/** Pixels per second. He is never in a hurry. */
const SPEED = 42;
/** Except after catnip. */
const WILD_SPEED = 330;

const CHOICES: readonly (readonly [pose: Pose, weight: number])[] = [
  ['idle', 5],
  ['blinking', 4],
  ['looking', 3],
  ['walking', 2],
];

export function nextAct(previous: Act, room: number, rng: Rng, still = false): Act {
  const here = { ...previous, x: Math.min(previous.x, room) };
  if (still) return { ...here, pose: 'sitting', duration: 60_000 };
  // After a walk or a blink he sits for a while.
  if (previous.pose !== 'idle')
    return { ...here, pose: 'idle', duration: randomInt(rng, 2500, 7000) };

  const total = CHOICES.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng() * total;
  const [pose] = CHOICES.find(([, weight]) => (roll -= weight) < 0) ?? CHOICES[0]!;
  switch (pose) {
    case 'blinking':
      return { ...here, pose, duration: 310 };
    case 'looking':
      return { ...here, pose, duration: 2500 };
    case 'walking': {
      const target = randomInt(rng, 0, Math.max(0, room));
      const distance = target - here.x;
      if (Math.abs(distance) < 60) return { ...here, pose: 'looking', duration: 2500 };
      return {
        pose,
        x: target,
        facing: distance > 0 ? 1 : -1,
        duration: (Math.abs(distance) / SPEED) * 1000,
      };
    }
    default:
      return { ...here, pose: 'idle', duration: randomInt(rng, 3000, 9000) };
  }
}

/** What he does after catnip: from one side to the other, and over and over. */
export function goWild(previous: Act, room: number, rng: Rng): Act {
  const x = Math.min(previous.x, room);
  const target = x > room / 2 ? randomInt(rng, 0, room * 0.3) : randomInt(rng, room * 0.7, room);
  const distance = Math.abs(target - x);
  if (distance < 40 || (previous.pose === 'running' && rng() < 0.5)) {
    return { ...previous, x, pose: 'rolling', duration: randomInt(rng, 1200, 2400) };
  }
  return {
    pose: 'running',
    x: target,
    facing: target > x ? 1 : -1,
    duration: (distance / WILD_SPEED) * 1000,
  };
}
