import type { Rng } from '../../../core/random.ts';
import type { Frame, Scene } from '../types.ts';

export interface Star {
  /** Where it is, seen from the middle. Divided by the distance this is a place on the screen. */
  x: number;
  y: number;
  /** The distance. */
  z: number;
  /** So that they do not all twinkle at once. */
  phase: number;
}

export const FAR = 1;
/** Closer than this, and it is behind you. */
export const NEAR = 0.04;
/** Distance per second at speed 1. */
const PACE = 0.05;
/** Large pixels per star. */
const SPACE = 480;
const MOST = 900;
/** Seconds between two blinks, and how long one takes. */
const BLINK = [5.3, 0.14] as const;

export const label = 'A flight through the stars';

export function create(width: number, height: number, rng: Rng) {
  const born = (z: number): Star => ({
    x: (rng() * 2 - 1) * z,
    y: (rng() * 2 - 1) * z,
    z,
    phase: rng() * Math.PI * 2,
  });
  const count = Math.min(MOST, Math.max(1, Math.round((width * height) / SPACE)));
  const stars = Array.from({ length: count }, () => born(NEAR + rng() * (FAR - NEAR)));

  const visible = ({ x, y, z }: Star): boolean => z >= NEAR && Math.abs(x) < z && Math.abs(y) < z;

  const project = ({ x, y, z }: Pick<Star, 'x' | 'y' | 'z'>) => ({
    x: Math.floor(((x / z + 1) / 2) * width),
    y: Math.floor(((y / z + 1) / 2) * height),
  });

  /** 0 to 1. It takes a few seconds from one to the other. */
  const twinkle = ({ phase }: Star, time: number): number =>
    0.55 + 0.45 * Math.sin(time * 0.9 + phase);

  const drawStar = (star: Star, { context, colors, time, speed, still }: Frame) => {
    const closeness = 1 - star.z / FAR;
    const size = star.z < 0.12 ? 3 : star.z < 0.3 ? 2 : 1;
    context.fillStyle = closeness > 0.6 ? colors.text : colors.green;
    const light = still ? (0.3 + closeness * 0.7) * twinkle(star, time) : closeness ** 1.4;
    const to = project(star);
    if (!still) {
      // The way it came, as long as it is fast.
      const from = project({ ...star, z: star.z + speed * PACE * 0.07 });
      const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
      context.globalAlpha = light * 0.35;
      for (let i = 0; i < steps; i++) {
        const x = Math.round(from.x + ((to.x - from.x) * i) / steps);
        const y = Math.round(from.y + ((to.y - from.y) * i) / steps);
        context.fillRect(x, y, Math.max(1, size - 1), Math.max(1, size - 1));
      }
    }
    context.globalAlpha = light;
    context.fillRect(to.x, to.y, size, size);
  };

  /** Two of them never come any closer. */
  const drawEyes = ({ context, colors, time }: Frame) => {
    const [pause, length] = BLINK;
    const open = time % pause > length;
    const x = Math.floor(width / 2);
    const y = Math.floor(height / 2) - (open ? 1 : 0);
    context.globalAlpha = Math.min(1, Math.max(0, time - 2) / 4);
    context.fillStyle = open ? colors.bright : colors.dark;
    for (const left of [x - 6, x + 3]) context.fillRect(left, y, 3, open ? 3 : 1);
  };

  return {
    stars,
    project,
    twinkle,
    update(dt, speed) {
      for (const [index, star] of stars.entries()) {
        star.z -= dt * speed * PACE;
        if (!visible(star)) stars[index] = born(FAR * (0.9 + rng() * 0.1));
      }
    },
    draw(frame) {
      for (const star of stars) drawStar(star, frame);
      drawEyes(frame);
      frame.context.globalAlpha = 1;
    },
  } satisfies Scene & Record<string, unknown>;
}
