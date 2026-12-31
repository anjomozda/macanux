import type { Rng } from '../../../core/random.ts';
import type { Frame, Scene } from '../types.ts';

export interface Drop {
  x: number;
  y: number;
  /** 1 to 3. Long ones are closer, and fall faster. */
  length: number;
  /** A light shower leaves some of them out. */
  falling: boolean;
}

export interface Splash {
  x: number;
  /** Seconds since the drop landed. */
  age: number;
}

/** Large pixels of sky per drop in the heaviest shower. */
const SPACE = 220;
const MOST = 700;
/** Height of the ground, in large pixels. */
const GROUND = 3;
/** Seconds that a splash is seen. */
const SPLASH = 0.25;
/** How much of the rain may come or go in a second. */
const CHANGE = 0.15;
/** Seconds. Two flashes are never closer than this. */
export const GAP = 3;
/** Seconds that a flash takes to fade. */
const FADE = 0.9;

/** The outline of somebody who sits on a roof and does not mind. */
const CAT = [
  '..#.....#....',
  '..##...##....',
  '..#.###.#....',
  '..#.....#....',
  '..#.....#....',
  '...#...#.....',
  '...#...#.....',
  '..#.....#....',
  '.#.......#...',
  '.#.......#.##',
  '.#.......#..#',
  '.#.......#.##',
  '.###########.',
];

export const label = 'Rain at night, with lightning far away';

export function create(width: number, height: number, rng: Rng) {
  const floor = Math.max(1, height - GROUND);
  const born = (y: number, falling: boolean): Drop => ({
    x: rng() * width,
    y,
    length: 1 + Math.floor(rng() * 3),
    falling,
  });

  let heavy = rng() < 0.5;
  const strength = (): number => (heavy ? 0.75 + rng() * 0.25 : 0.15 + rng() * 0.2);
  let aim = strength();
  let intensity = aim;
  let until = 8 + rng() * 8;

  const count = Math.min(MOST, Math.max(1, Math.round((width * height) / SPACE)));
  const drops = Array.from({ length: count }, (_, i) => born(rng() * floor, i < count * intensity));
  const splashes: Splash[] = [];

  let time = 0;
  let strike = 2 + rng() * 6;
  let flash = 0;

  const weather = (dt: number): void => {
    if (time >= until) {
      // Heavy and light take turns.
      heavy = !heavy;
      aim = strength();
      until = time + 8 + rng() * 8;
    }
    intensity += Math.sign(aim - intensity) * Math.min(Math.abs(aim - intensity), CHANGE * dt);
  };

  const house = ({ context, colors }: Frame): void => {
    const size = height >= 200 ? 2 : 1;
    const middle = Math.round(width * 0.7);
    const ridge = height - Math.max(CAT.length * size, Math.round(height / 6));
    const flat = 8 * size;
    context.fillStyle = colors.muted;
    for (let x = 0; x < width; x++) {
      const y = ridge + Math.round(Math.max(0, Math.abs(x - middle) - flat) / 2);
      if (y < floor) context.fillRect(x, y, 1, 1);
    }
    const left = middle - Math.floor((CAT[0]!.length * size) / 2);
    for (const [row, line] of CAT.entries()) {
      for (const [column, pixel] of [...line].entries()) {
        if (pixel !== '#') continue;
        context.fillRect(left + column * size, ridge - (CAT.length - row) * size, size, size);
      }
    }
  };

  return {
    drops,
    splashes,
    get intensity() {
      return intensity;
    },
    get flash() {
      return flash;
    },
    update(dt, speed) {
      time += dt;
      weather(dt);
      flash = Math.max(0, flash - dt / FADE);
      if (time >= strike) {
        flash = 1;
        strike = time + GAP + 5 + rng() * 15;
      }

      for (let i = splashes.length - 1; i >= 0; i--) {
        splashes[i]!.age += dt;
        if (splashes[i]!.age >= SPLASH) splashes.splice(i, 1);
      }

      const wanted = count * intensity;
      const pace = dt * (0.5 + speed * 0.1);
      for (const [index, drop] of drops.entries()) {
        if (!drop.falling) {
          if (index < wanted) drops[index] = born(-rng() * floor, true);
          continue;
        }
        drop.y += (60 + drop.length * 40) * pace;
        if (drop.y + drop.length < floor) continue;
        splashes.push({ x: Math.floor(drop.x), age: 0 });
        drops[index] = born(-rng() * 16, index < wanted);
      }
    },
    draw(frame: Frame) {
      const { context, colors, still } = frame;
      // Lightning moves, so whoever has asked for less motion gets none of it.
      if (flash > 0 && !still) {
        context.globalAlpha = flash * 0.5;
        context.fillStyle = colors.dark;
        context.fillRect(0, 0, width, height);
        context.globalAlpha = flash;
        house(frame);
        context.globalAlpha = 1;
      }
      context.fillStyle = colors.dark;
      context.fillRect(0, floor, width, height - floor);
      const shades = [colors.dark, colors.muted, colors.green];
      for (const { x, y, length, falling } of drops) {
        if (!falling) continue;
        context.fillStyle = shades[length - 1]!;
        context.fillRect(Math.floor(x), Math.floor(y), 1, length * 2);
      }
      context.fillStyle = colors.muted;
      for (const { x, age } of splashes) {
        const away = 1 + Math.floor((age / SPLASH) * 3);
        const up = age < SPLASH / 2 ? 2 : 1;
        context.fillRect(x - away, floor - up, 1, 1);
        context.fillRect(x + away, floor - up, 1, 1);
      }
    },
  } satisfies Scene & Record<string, unknown>;
}
