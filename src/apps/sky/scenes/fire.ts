import type { Rng } from '../../../core/random.ts';
import type { Frame, Scene } from '../types.ts';

export interface Spark {
  x: number;
  y: number;
  /** Seconds that it has left. */
  life: number;
}

/** Large pixels per cell of the fire. */
const CELL = 2;
/** Part of the screen that can burn. */
const REACH = 0.6;
/** How long a flare takes to fade, in seconds. */
const FADE = 1.2;

export const label = 'A fire that burns in green';
/** Keys feed it instead of ending it. */
export const takesKeys = true;

export function create(width: number, height: number, rng: Rng) {
  const columns = Math.max(1, Math.ceil(width / CELL));
  const rows = Math.max(2, Math.ceil((height * REACH) / CELL));
  /** 0 is cold and 1 is as hot as it gets, row by row from the top. */
  const heat = new Float32Array(columns * rows);
  const sparks: Spark[] = [];
  let flare = 0;
  let out = false;
  let waiting = 0;

  const spark = (): void => {
    sparks.push({
      x: rng() * width,
      y: height - rng() * rows * CELL * 0.4,
      life: 1 + rng() * 1.5,
    });
  };

  /** Every cell takes the heat from below, a little to one side, and loses some of it. */
  const burn = (): void => {
    // A dying fire loses its heat faster.
    const cooling = (out ? 4 : 1 - 0.35 * flare) / (rows * 0.6);
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < columns; x++) {
        const side = Math.min(columns - 1, Math.max(0, x + Math.floor(rng() * 3) - 1));
        heat[y * columns + x] = Math.max(0, heat[(y + 1) * columns + side]! - rng() * 2 * cooling);
      }
    }
    for (let x = 0; x < columns; x++) {
      heat[(rows - 1) * columns + x] = out ? 0 : Math.min(1, 0.55 + rng() * 0.45 + flare * 0.3);
    }
  };

  return {
    columns,
    rows,
    heat,
    sparks,
    get flare() {
      return flare;
    },
    feed() {
      if (out) return;
      flare = 1;
      for (let i = 0; i < 4; i++) spark();
    },
    quench() {
      if (out) return;
      out = true;
      flare = 0;
      for (let i = 0; i < 8; i++) spark();
    },
    done: () => out && sparks.length === 0 && heat.every((value) => value === 0),
    update(dt, speed) {
      flare = Math.max(0, flare - dt / FADE);
      waiting += dt * (14 + speed * 4);
      for (; waiting >= 1; waiting--) {
        burn();
        if (!out && rng() < 0.15) spark();
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const flying = sparks[i]!;
        flying.life -= dt;
        flying.y -= dt * (20 + speed * 4);
        flying.x += (rng() - 0.5) * dt * 60;
        if (flying.life <= 0) sparks.splice(i, 1);
      }
    },
    draw({ context, colors, still }: Frame) {
      // With less motion nothing is ever updated, so the fire is lit once and stays like that.
      if (still && heat.every((value) => value === 0)) for (let i = 0; i < rows; i++) burn();
      const shades = [colors.dark, colors.muted, colors.green, colors.text];
      const top = height - rows * CELL;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) {
          const value = heat[y * columns + x]!;
          if (value < 0.08) continue;
          context.fillStyle = shades[Math.min(3, Math.floor(value * 4))]!;
          context.fillRect(x * CELL, top + y * CELL, CELL, CELL);
        }
      }
      context.fillStyle = colors.text;
      for (const { x, y, life } of sparks) {
        context.globalAlpha = Math.min(1, life);
        context.fillRect(Math.floor(x), Math.floor(y), 1, 1);
      }
      context.globalAlpha = 1;
    },
  } satisfies Scene & Record<string, unknown>;
}
