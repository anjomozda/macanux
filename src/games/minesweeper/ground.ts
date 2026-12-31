export interface Size {
  columns: number;
  rows: number;
  cats: number;
}

/** What lies on the floor, and what is known about it. Fields are numbered row by row. */
export interface Ground {
  size: Size;
  cats: ReadonlySet<number>;
  opened: ReadonlySet<number>;
  marks: ReadonlySet<number>;
}

/** The fields next to one, three to eight. */
export function around({ columns, rows }: Size, cell: number): number[] {
  const x = cell % columns;
  const y = Math.floor(cell / columns);
  const cells: number[] = [];
  for (let row = Math.max(0, y - 1); row <= Math.min(rows - 1, y + 1); row++) {
    for (let column = Math.max(0, x - 1); column <= Math.min(columns - 1, x + 1); column++) {
      if (row !== y || column !== x) cells.push(row * columns + column);
    }
  }
  return cells;
}

export const catsAround = ({ size, cats }: Pick<Ground, 'size' | 'cats'>, cell: number): number =>
  around(size, cell).filter((other) => cats.has(other)).length;

/** Opens fields, and goes on by itself where nobody is around. */
export function spread(field: Ground, cells: Iterable<number>): Set<number> {
  const opened = new Set(field.opened);
  const waiting = [...cells];
  while (waiting.length > 0) {
    const cell = waiting.pop()!;
    if (opened.has(cell) || field.marks.has(cell)) continue;
    opened.add(cell);
    if (catsAround(field, cell) === 0) waiting.push(...around(field.size, cell));
  }
  return opened;
}
