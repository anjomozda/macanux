import type { Rng } from '../../../core/random.ts';
import type { Frame, Scene } from '../types.ts';

export interface Flake {
  x: number;
  y: number;
  /** 1 to 3. Big ones are closer, and fall faster. */
  size: number;
  /** So that they do not all sway together. */
  phase: number;
}

/** Large pixels of sky per flake. */
const SPACE = 700;
const MOST = 700;
/** Speed of the wind at most, and how fast it may change, both per second. */
const GUST = 14;
export const TURN = 3;
/** Grains that a flake leaves behind, for each step of its size. */
const GRAINS = 3;
/** How far a grain rolls before it stays where it is. */
const ROLL = 40;

export const label = 'Snow that stays on the ground';

export function create(width: number, height: number, rng: Rng) {
  /** As high as snow and ground may get together. */
  const limit = Math.max(4, Math.round(height / 5));

  // Three waves and a few stones.
  const phases = [rng(), rng(), rng()].map((value) => value * Math.PI * 2);
  const hill = Math.min(limit / 3, height / 30);
  const ground = Array.from({ length: width }, (_, x) =>
    Math.max(
      1,
      Math.round(
        hill * (1 + 0.5 * Math.sin(x / 23 + phases[0]!) + 0.3 * Math.sin(x / 9 + phases[1]!)) +
          1.5 * Math.sin(x / 2.7 + phases[2]!) +
          rng() * 3,
      ),
    ),
  );
  const pile = Array.from({ length: width }, () => 0);
  const top = (x: number): number => ground[x]! + pile[x]!;

  const born = (y: number): Flake => ({
    x: rng() * width,
    y,
    size: 1 + Math.floor(rng() ** 2 * 3),
    phase: rng() * Math.PI * 2,
  });
  const count = Math.min(MOST, Math.max(1, Math.round((width * height) / SPACE)));
  const flakes = Array.from({ length: count }, () => born(rng() * Math.max(0, height - limit)));

  let time = 0;
  let wind = 0;
  let aim = 0;
  let until = 0;
  let sliding = false;

  /** A grain rolls downhill until it lies in a gap. */
  const settle = (from: number): void => {
    // While it slides, there is nothing to hold on to.
    if (sliding) return;
    let x = from;
    for (let i = 0; i < ROLL; i++) {
      const sides = rng() < 0.5 ? [x - 1, x + 1] : [x + 1, x - 1];
      const lower = sides.find((side) => side >= 0 && side < width && top(side) <= top(x) - 1);
      if (lower === undefined) break;
      x = lower;
    }
    if (top(x) < limit) pile[x] = Math.min(pile[x]! + 1, limit - ground[x]!);
    if (top(x) >= limit) sliding = true;
  };

  const blow = (dt: number): void => {
    if (time >= until) {
      aim = (rng() * 2 - 1) * GUST;
      until = time + 4 + rng() * 6;
    }
    wind += Math.sign(aim - wind) * Math.min(Math.abs(aim - wind), TURN * dt);
  };

  const slide = (dt: number): void => {
    let highest = 0;
    for (let x = 0; x < width; x++) {
      pile[x] = Math.max(0, pile[x]! - (dt * limit) / 2);
      highest = Math.max(highest, pile[x]!);
    }
    if (highest <= limit / 4) sliding = false;
  };

  return {
    flakes,
    ground,
    pile,
    limit,
    get wind() {
      return wind;
    },
    get sliding() {
      return sliding;
    },
    update(dt, speed) {
      const pace = dt * (0.4 + speed * 0.12);
      time += dt;
      blow(dt);
      if (sliding) slide(dt);
      for (const [index, flake] of flakes.entries()) {
        flake.y += (6 + flake.size * 8) * pace;
        const sway = Math.sin(time * 1.3 + flake.phase) * 4;
        flake.x += (wind * (0.5 + flake.size / 4) + sway) * pace;
        flake.x = ((flake.x % width) + width) % width;
        const x = Math.min(width - 1, Math.floor(flake.x));
        if (flake.y + flake.size < height - top(x)) continue;
        for (let grain = 0; grain < flake.size * GRAINS; grain++) settle(x);
        flakes[index] = born(-rng() * 8);
      }
    },
    draw({ context, colors }: Frame) {
      for (let x = 0; x < width; x++) {
        const snow = Math.round(pile[x]!);
        context.fillStyle = colors.dark;
        context.fillRect(x, height - ground[x]!, 1, ground[x]!);
        context.fillStyle = colors.text;
        context.fillRect(x, height - ground[x]! - snow, 1, snow);
      }
      const shades = [colors.muted, colors.green, colors.text];
      for (const { x, y, size } of flakes) {
        context.fillStyle = shades[size - 1]!;
        context.fillRect(Math.floor(x), Math.floor(y), size, size);
      }
    },
  } satisfies Scene & Record<string, unknown>;
}
