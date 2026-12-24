import type { Rng } from '../../core/random.ts';
import { randomInt } from '../../core/random.ts';

/**
 * The alphabet of the rain. Most of it is made up on the spot, stroke by stroke. A few signs
 * are not: look long enough and there is a paw, a fish, an eye, a cat and a nine.
 */
export const GLYPH_WIDTH = 5;
export const GLYPH_HEIGHT = 7;

export type Glyph = readonly string[];

export const SIGNS: readonly Glyph[] = [
  ['.....', '#.#.#', '#.#.#', '.....', '.###.', '#####', '.#.#.'],
  ['.....', '.##.#', '#####', '#.##.', '#####', '.##.#', '.....'],
  ['.....', '.###.', '#...#', '#.#.#', '#...#', '.###.', '.....'],
  ['#...#', '##.##', '#####', '#.#.#', '#####', '.###.', '.....'],
  ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
];

type Pixels = boolean[][];

const horizontal = (pixels: Pixels, y: number, from: number, to: number) => {
  for (let x = from; x <= to; x++) pixels[y]![x] = true;
};

const vertical = (pixels: Pixels, x: number, from: number, to: number) => {
  for (let y = from; y <= to; y++) pixels[y]![x] = true;
};

/** Two or three strokes, the way letters are written: across, down, and sometimes a hook. */
export function inventGlyph(rng: Rng): Glyph {
  const pixels: Pixels = Array.from({ length: GLYPH_HEIGHT }, () =>
    Array.from({ length: GLYPH_WIDTH }, () => false),
  );
  const strokes = randomInt(rng, 2, 3);
  for (let i = 0; i < strokes; i++) {
    if (rng() < 0.5) {
      const from = randomInt(rng, 0, 1);
      horizontal(pixels, randomInt(rng, 0, GLYPH_HEIGHT - 1), from, randomInt(rng, 3, 4));
    } else {
      const from = randomInt(rng, 0, 3);
      vertical(pixels, randomInt(rng, 0, GLYPH_WIDTH - 1), from, randomInt(rng, from + 2, 6));
    }
  }
  if (rng() < 0.6) {
    const x = randomInt(rng, 1, 3);
    const y = randomInt(rng, 1, 4);
    for (let i = 0; i < 3; i++) if (x - i >= 0) pixels[y + i]![x - i] = true;
  }
  return pixels.map((row) => row.map((on) => (on ? '#' : '.')).join(''));
}
