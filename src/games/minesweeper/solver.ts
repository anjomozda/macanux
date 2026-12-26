import { around, catsAround, spread, type Size } from './ground.ts';

/** So many cats are in these fields. */
interface Clue {
  cells: ReadonlySet<number>;
  cats: number;
}

export interface Conclusions {
  safe: Set<number>;
  cats: Set<number>;
}

const minus = (a: ReadonlySet<number>, b: ReadonlySet<number>): number[] =>
  [...a].filter((cell) => !b.has(cell));

/**
 * What follows from the numbers on the open fields, and from how many cats there are. It only
 * thinks the way people do: one number, or two numbers next to each other. No long "what if".
 */
export function deduce(size: Size, numbers: ReadonlyMap<number, number>): Conclusions {
  const safe = new Set<number>();
  const cats = new Set<number>();
  const closed = Array.from({ length: size.columns * size.rows }, (_, cell) => cell).filter(
    (cell) => !numbers.has(cell),
  );
  let clues: Clue[] = [...numbers].map(([cell, count]) => ({
    cells: new Set(around(size, cell).filter((other) => !numbers.has(other))),
    cats: count,
  }));
  clues.push({ cells: new Set(closed), cats: size.cats });

  const conclude = (cells: Iterable<number>, into: Set<number>) => {
    for (const cell of cells) into.add(cell);
  };

  for (;;) {
    const known = safe.size + cats.size;
    // Leaves out what is known already.
    clues = clues
      .map((clue) => ({
        cells: new Set([...clue.cells].filter((cell) => !safe.has(cell) && !cats.has(cell))),
        cats: clue.cats - [...clue.cells].filter((cell) => cats.has(cell)).length,
      }))
      .filter(({ cells }) => cells.size > 0);
    for (const clue of clues) {
      if (clue.cats === 0) conclude(clue.cells, safe);
      else if (clue.cats === clue.cells.size) conclude(clue.cells, cats);
    }
    if (safe.size + cats.size > known) continue;

    for (const a of clues) {
      for (const b of clues) {
        if (a === b || a.cats < b.cats) continue;
        const onlyA = minus(a.cells, b.cells);
        // When a needs all of its own fields to have that many more, b has none of its own.
        if (onlyA.length === a.cells.size || onlyA.length !== a.cats - b.cats) continue;
        conclude(onlyA, cats);
        conclude(minus(b.cells, a.cells), safe);
      }
      if (safe.size + cats.size > known) break;
    }
    if (safe.size + cats.size === known) return { safe, cats };
  }
}

/** Plays a field from its first click, without ever guessing. */
export function canBeSolved(size: Size, cats: ReadonlySet<number>, first: number): boolean {
  const field = { size, cats, marks: new Set<number>() };
  const all = size.columns * size.rows - cats.size;
  let opened = spread({ ...field, opened: new Set() }, [first]);
  while (opened.size < all) {
    const numbers = new Map([...opened].map((cell) => [cell, catsAround(field, cell)] as const));
    const { safe } = deduce(size, numbers);
    if (safe.size === 0) return false;
    opened = spread({ ...field, opened }, safe);
  }
  return true;
}
