import { randomInt, type Rng } from '../../core/random.ts';

/** Brightness goes from 0, dark, over 6 to 7, which is the head of a drop. */
export const LEVELS = 7;

interface Drop {
  head: number;
  speed: number;
  length: number;
}

export interface RainOptions {
  columns: number;
  rows: number;
  glyphs: number;
  rng: Rng;
}

/** Falling characters as plain numbers. How they look is somebody else's business. */
export class Rain {
  readonly columns: number;
  readonly rows: number;
  /** Index of the character in each cell, row by row. */
  readonly glyphs: Uint8Array;
  readonly levels: Uint8Array;
  /** Two for every column, so that there is always something to look at. */
  readonly #drops: Drop[];
  readonly #count: number;
  readonly #rng: Rng;

  constructor({ columns, rows, glyphs, rng }: RainOptions) {
    this.columns = columns;
    this.rows = rows;
    this.#rng = rng;
    this.#count = glyphs;
    this.glyphs = Uint8Array.from({ length: columns * rows }, () => this.#glyph());
    this.levels = new Uint8Array(columns * rows);
    // Everything starts above the screen, so that the rain has a beginning.
    this.#drops = Array.from({ length: 2 * columns }, () => this.#drop(rows * 1.6));
  }

  /** Moves on and returns the cells that look different now. */
  step(): number[] {
    const { columns, rows, levels, glyphs } = this;
    const changed: number[] = [];
    for (const [index, drop] of this.#drops.entries()) {
      drop.head += drop.speed;
      if (drop.head - drop.length > rows) this.#drops[index] = this.#drop(rows * 0.6);
    }
    for (let x = 0; x < columns; x++) {
      const pair = [this.#drops[x]!, this.#drops[x + columns]!] as const;
      for (let y = 0; y < rows; y++) {
        const cell = y * columns + x;
        const level = Math.max(brightness(pair[0], y), brightness(pair[1], y));
        // A new head writes a new character. Now and then an old one changes its mind.
        const rewrite =
          level === LEVELS ? levels[cell] !== LEVELS : level > 0 && this.#rng() < 0.012;
        if (rewrite) glyphs[cell] = this.#glyph();
        else if (level === levels[cell]) continue;
        levels[cell] = level;
        changed.push(cell);
      }
    }
    return changed;
  }

  #glyph(): number {
    return Math.floor(this.#rng() * this.#count);
  }

  #drop(above: number): Drop {
    return {
      head: -randomInt(this.#rng, 1, Math.max(2, Math.round(above))),
      speed: 0.35 + this.#rng() * 0.65,
      length: randomInt(this.#rng, 6, Math.max(8, Math.round(this.rows * 0.7))),
    };
  }
}

function brightness({ head, length }: Drop, y: number): number {
  const behind = Math.floor(head) - y;
  if (behind < 0 || behind >= length) return 0;
  return behind === 0 ? LEVELS : Math.ceil((LEVELS - 1) * (1 - behind / length));
}
