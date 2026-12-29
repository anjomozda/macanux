export type Change<T> =
  { kind: 'same'; a: number; b: number; item: T } | { kind: 'removed' | 'added'; item: T };

/**
 * Two texts that have less than this in common are no longer compared line by line. The memory
 * this needs grows with the square of the number of changes.
 */
const MAX_CHANGES = 4000;

/**
 * The shortest way from one list to another, found with the algorithm of Eugene W. Myers: walk
 * along equal items for free, pay for every step to the side, and keep for every number of
 * steps the furthest point that can be reached on each diagonal.
 */
export function diff<T>(a: readonly T[], b: readonly T[]): Change<T>[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  ) {
    end++;
  }
  const same = (from: number, count: number, shift: number): Change<T>[] =>
    Array.from({ length: count }, (_, i) => ({
      kind: 'same',
      a: from + i,
      b: from + i + shift,
      item: a[from + i]!,
    }));
  return [
    ...same(0, start, 0),
    ...middle(a.slice(start, a.length - end), b.slice(start, b.length - end), start),
    ...same(a.length - end, end, b.length - a.length),
  ];
}

function middle<T>(a: readonly T[], b: readonly T[], offset: number): Change<T>[] {
  const limit = Math.min(a.length + b.length, MAX_CHANGES);
  const furthest = new Int32Array(2 * limit + 3);
  const at = (diagonal: number) => diagonal + limit + 1;
  const history: Int32Array[] = [];
  /** Whether the best way to a diagonal comes from the one above, which adds an item. */
  const comesFromAbove = (reached: Int32Array, d: number, k: number, zero: number) =>
    k === -d || (k !== d && reached[zero + k - 1]! < reached[zero + k + 1]!);

  for (let d = 0; d <= limit; d++) {
    // Only the diagonals from -d to d can have been reached so far.
    history.push(furthest.slice(at(-d - 1), at(d + 1) + 1));
    for (let k = -d; k <= d; k += 2) {
      let x = comesFromAbove(furthest, d, k, at(0))
        ? furthest[at(k + 1)]!
        : furthest[at(k - 1)]! + 1;
      while (x < a.length && x - k < b.length && a[x] === b[x - k]) x++;
      furthest[at(k)] = x;
      if (x >= a.length && x - k >= b.length) return walkBack(d);
    }
  }
  return [
    ...a.map((item): Change<T> => ({ kind: 'removed', item })),
    ...b.map((item): Change<T> => ({ kind: 'added', item })),
  ];

  function walkBack(steps: number): Change<T>[] {
    const changes: Change<T>[] = [];
    let x = a.length;
    let y = b.length;
    const stepBackAlong = (untilX: number) => {
      while (x > untilX) {
        x--;
        y--;
        changes.push({ kind: 'same', a: x + offset, b: y + offset, item: a[x]! });
      }
    };
    for (let d = steps; d > 0; d--) {
      const reached = history[d]!;
      const zero = d + 1;
      const k = x - y;
      const above = comesFromAbove(reached, d, k, zero);
      const previousX = reached[zero + (above ? k + 1 : k - 1)]!;
      stepBackAlong(above ? previousX : previousX + 1);
      if (above) changes.push({ kind: 'added', item: b[--y]! });
      else changes.push({ kind: 'removed', item: a[--x]! });
    }
    stepBackAlong(0);
    return changes.reverse();
  }
}

export interface Hunk<T> {
  /** Line numbers count from 1, as people do. */
  a: { start: number; count: number };
  b: { start: number; count: number };
  changes: Change<T>[];
}

/** Groups changes that are close to each other, together with some lines around them. */
export function hunks<T>(changes: readonly Change<T>[], context: number): Hunk<T>[] {
  const result: Hunk<T>[] = [];
  let [a, b] = [0, 0];
  let open: Hunk<T> | undefined;
  let quiet = 0;
  const add = (hunk: Hunk<T>, change: Change<T>) => {
    hunk.changes.push(change);
    if (change.kind !== 'added') hunk.a.count++;
    if (change.kind !== 'removed') hunk.b.count++;
  };
  const close = () => {
    if (!open) return;
    const spare = Math.max(0, quiet - context);
    if (spare > 0) open.changes.splice(-spare);
    open.a.count -= spare;
    open.b.count -= spare;
    // An empty side is described by the line before it.
    if (open.a.count === 0) open.a.start--;
    if (open.b.count === 0) open.b.start--;
    result.push(open);
    open = undefined;
  };

  for (const [index, change] of changes.entries()) {
    if (change.kind === 'same') {
      quiet++;
      if (open) add(open, change);
      if (quiet > 2 * context) close();
    } else {
      if (!open) {
        const before = changes.slice(Math.max(0, index - Math.min(context, quiet)), index);
        open = {
          a: { start: a - before.length + 1, count: 0 },
          b: { start: b - before.length + 1, count: 0 },
          changes: [],
        };
        for (const earlier of before) add(open, earlier);
      }
      quiet = 0;
    }
    if (change.kind !== 'same') add(open!, change);
    if (change.kind !== 'added') a++;
    if (change.kind !== 'removed') b++;
  }
  close();
  return result;
}
