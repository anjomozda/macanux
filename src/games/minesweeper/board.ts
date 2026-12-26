import type { Rng } from '../../core/random.ts';
import { around, catsAround, spread, type Ground, type Size } from './ground.ts';
import { canBeSolved } from './solver.ts';

/** They also fit on a phone, when it shows the rows as columns. */
export const SIZES: readonly Size[] = [
  { columns: 9, rows: 9, cats: 9 },
  { columns: 12, rows: 9, cats: 18 },
  { columns: 16, rows: 10, cats: 36 },
];

/** One round. It is never changed, every move returns a new one. */
export interface Field extends Ground {
  /** Nobody lies down before the first field is open. */
  state: 'new' | 'playing' | 'won' | 'lost';
  /** The one that was woken up. */
  awake?: number;
}

export const newField = (size: Size): Field => ({
  size,
  state: 'new',
  cats: new Set(),
  opened: new Set(),
  marks: new Set(),
});

/** Tries until there is a night that can be survived without luck. */
function layDown(size: Size, first: number, rng: Rng): Set<number> {
  const quiet = new Set([first, ...around(size, first)]);
  const free = Array.from({ length: size.columns * size.rows }, (_, cell) => cell).filter(
    (cell) => !quiet.has(cell),
  );
  for (let tries = 0; ; tries++) {
    // Never needed so far. One cat less is better than a machine that thinks forever.
    const count = size.cats - Math.floor(tries / 2000);
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(rng() * (free.length - i));
      [free[i], free[j]] = [free[j]!, free[i]!];
    }
    const cats = new Set(free.slice(0, count));
    if (canBeSolved({ ...size, cats: count }, cats, first)) return cats;
  }
}

/**
 * Opens a field. On an open number whose cats are all marked, it opens the others around it.
 * Returns the same field when nothing has happened.
 */
export function press(field: Field, cell: number, rng: Rng): Field {
  const { size, opened, marks, state } = field;
  if (state === 'won' || state === 'lost' || marks.has(cell)) return field;
  const cats = state === 'new' ? layDown(size, cell, rng) : field.cats;

  let targets = [cell];
  if (opened.has(cell)) {
    const others = around(size, cell).filter((other) => !opened.has(other));
    targets = others.filter((other) => !marks.has(other));
    if (others.length - targets.length !== catsAround(field, cell)) return field;
    if (targets.length === 0) return field;
  }

  const awake = targets.find((target) => cats.has(target));
  if (awake !== undefined) {
    const safe = targets.filter((target) => !cats.has(target));
    return { ...field, cats, opened: spread({ ...field, cats }, safe), state: 'lost', awake };
  }
  const now = spread({ ...field, cats }, targets);
  const won = now.size === size.columns * size.rows - cats.size;
  return {
    ...field,
    cats,
    opened: now,
    state: won ? 'won' : 'playing',
    marks: won ? cats : marks,
  };
}

/** Marks a closed field, or takes the mark away. */
export function mark(field: Field, cell: number): Field {
  if (field.state === 'won' || field.state === 'lost' || field.opened.has(cell)) return field;
  const marks = new Set(field.marks);
  if (!marks.delete(cell)) marks.add(cell);
  return { ...field, marks };
}

/** The clock of old machines had three digits. */
export const LONGEST = 999;

/** Open fields count, more so on a higher level. Whoever finishes also gets what is on the clock. */
export const scoreOf = ({ opened, state }: Field, level: number, seconds: number): number =>
  (opened.size + (state === 'won' ? Math.max(0, LONGEST - seconds) : 0)) * (level + 1);
