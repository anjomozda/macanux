import { describe, expect, it } from 'vitest';
import { pick, seededRng } from '../../core/random.ts';
import { mark, newField, press, scoreOf, SIZES, type Field } from './board.ts';
import { around, catsAround, type Size } from './ground.ts';
import { deduce } from './solver.ts';

const never = () => {
  throw new Error('the cats are already asleep');
};

/** A field from a drawing. `*` is a cat, and somebody has already begun. */
function drawn(rows: readonly string[], opened: readonly number[] = []): Field {
  const text = rows.join('');
  const cats = new Set([...text].flatMap((char, i) => (char === '*' ? [i] : [])));
  const size = { columns: rows[0]!.length, rows: rows.length, cats: cats.size };
  return { ...newField(size), cats, opened: new Set(opened), state: 'playing' };
}
const sorted = (cells: Iterable<number>) => [...cells].sort((a, b) => a - b);

describe('the first field', () => {
  it.each(SIZES.map((size, level) => [level, size] as const))(
    'is safe on level %i, wherever it is',
    (_, size) => {
      const last = size.columns * size.rows - 1;
      for (const [seed, first] of [0, size.columns - 1, last, 40, 41, 22].entries()) {
        const field = press(newField(size), first, seededRng(seed));
        expect(field.state).toBe('playing');
        expect(field.cats.size).toBe(size.cats);
        expect(catsAround(field, first), 'there is room to begin').toBe(0);
        expect(field.opened.size).toBeGreaterThan(3);
      }
    },
  );

  it('is not always the same', () => {
    const one = press(newField(SIZES[0]!), 40, seededRng(1));
    const other = press(newField(SIZES[0]!), 40, seededRng(2));
    expect(sorted(one.cats)).not.toEqual(sorted(other.cats));
  });
});

describe('numbers', () => {
  it('count the cats next door', () => {
    const field = drawn(['*..*', '.*..', '....']);
    const numbers = Array.from({ length: 12 }, (_, i) => catsAround(field, i));
    expect(numbers).toEqual([1, 2, 2, 0, 2, 1, 2, 1, 1, 1, 1, 0]);
  });

  it('know that a row ends', () => {
    const size = { columns: 4, rows: 3, cats: 0 };
    expect(sorted(around(size, 0))).toEqual([1, 4, 5]);
    expect(sorted(around(size, 7))).toEqual([2, 3, 6, 10, 11]);
    expect(sorted(around(size, 5))).toEqual([0, 1, 2, 4, 6, 8, 9, 10]);
  });
});

describe('opening', () => {
  it('goes on by itself where nobody is around, up to the numbers', () => {
    const field = press(drawn(['....*', '.....', '.....']), 10, never);
    expect(field.state).toBe('won');
    const wall = press(drawn(['..*..', '..*..', '..*..']), 0, never);
    expect(sorted(wall.opened)).toEqual([0, 1, 5, 6, 10, 11]);
    expect(wall.state).toBe('playing');
  });

  it('stops at a mark, which has to be taken away first', () => {
    const marked = mark(drawn(['....*']), 1);
    expect(sorted(press(marked, 0, never).opened)).toEqual([0]);
    expect(press(marked, 1, never)).toBe(marked);
    expect(press(mark(marked, 1), 0, never).state).toBe('won');
  });

  it('is over when all the others are open, and then every cat has a mark', () => {
    const almost = press(drawn(['*.*']), 1, never);
    expect(almost.state).toBe('won');
    expect(sorted(almost.marks)).toEqual([0, 2]);
  });

  it('wakes somebody up, and after that nothing moves', () => {
    const field = press(drawn(['*..', '...', '..*']), 8, never);
    expect(field).toMatchObject({ state: 'lost', awake: 8 });
    expect(press(field, 1, never)).toBe(field);
    expect(mark(field, 0)).toBe(field);
  });
});

describe('marks', () => {
  it('come and go, and only on closed fields', () => {
    const field = drawn(['*..', '...'], [1]);
    expect(sorted(mark(field, 0).marks)).toEqual([0]);
    expect(sorted(mark(mark(field, 0), 0).marks)).toEqual([]);
    expect(mark(field, 1)).toBe(field);
  });

  it('are possible before the first field is open', () => {
    const field = mark(newField(SIZES[0]!), 3);
    expect(press(field, 3, never)).toBe(field);
    expect(press(field, 40, seededRng(3)).state).toBe('playing');
  });
});

describe('a number that is pressed again', () => {
  const start = drawn(['*..', '...', '*..'], [4]);

  it('opens the rest when all of its cats are marked', () => {
    const field = press(mark(mark(start, 0), 6), 4, never);
    expect(field.state).toBe('won');
  });

  it('does nothing while a mark is missing, or when there are too many', () => {
    const one = mark(start, 0);
    expect(press(one, 4, never)).toBe(one);
    const three = mark(mark(one, 6), 1);
    expect(press(three, 4, never)).toBe(three);
  });

  it('trusts the marks, also the wrong ones', () => {
    const field = press(mark(mark(start, 0), 1), 4, never);
    expect(field).toMatchObject({ state: 'lost', awake: 6 });
  });
});

/** Only what somebody in front of the screen can see. */
const seen = (field: Field) =>
  new Map([...field.opened].map((cell) => [cell, catsAround(field, cell)]));

describe('every field', () => {
  it.each(SIZES.map((size, level) => [level, size] as const))(
    'on level %i can be finished without guessing',
    (level, size) => {
      const cells = size.columns * size.rows;
      for (let seed = 0; seed < 15; seed++) {
        const rng = seededRng(seed * 31 + level);
        let field = press(newField(size), Math.floor(rng() * cells), rng);
        while (field.state === 'playing') {
          const { safe } = deduce(size, seen(field));
          expect(safe.size, `seed ${seed}: something is certain`).toBeGreaterThan(0);
          for (const cell of safe) field = press(field, cell, never);
        }
        expect(field.state).toBe('won');
      }
    },
    20_000,
  );

  it('is finished with conclusions that are true in every possible case', () => {
    const size: Size = { columns: 4, rows: 4, cats: 4 };
    const layouts: Set<number>[] = [];
    for (let bits = 0; bits < 2 ** 16; bits++) {
      const cats = Array.from({ length: 16 }, (_, i) => i).filter((i) => (bits >> i) & 1);
      if (cats.length === size.cats) layouts.push(new Set(cats));
    }
    const rng = seededRng(5);
    let conclusions = 0;
    for (let round = 0; round < 150; round++) {
      const cats = pick(rng, layouts);
      const free = Array.from({ length: 16 }, (_, i) => i).filter((i) => !cats.has(i));
      const field: Field = {
        ...newField(size),
        cats,
        opened: new Set(free.filter(() => rng() < 0.5)),
        state: 'playing',
      };
      const numbers = seen(field);
      const possible = layouts.filter((layout) =>
        [...numbers].every(
          ([cell, count]) =>
            !layout.has(cell) && catsAround({ size, cats: layout }, cell) === count,
        ),
      );
      const { safe, cats: found } = deduce(size, numbers);
      for (const cell of safe) expect(possible.some((layout) => layout.has(cell))).toBe(false);
      for (const cell of found) expect(possible.every((layout) => layout.has(cell))).toBe(true);
      conclusions += safe.size + found.size;
    }
    expect(conclusions).toBeGreaterThan(300);
  });
});

describe('the score', () => {
  const lost: Field = { ...drawn(['*....'], [2, 3, 4]), state: 'lost', awake: 0 };
  const won: Field = { ...drawn(['*....'], [1, 2, 3, 4]), state: 'won' };

  it('counts open fields, and more on a higher level', () => {
    expect(scoreOf(lost, 0, 10)).toBe(3);
    expect(scoreOf(lost, 2, 10)).toBe(9);
  });

  it('is higher for those who finish, and are quick', () => {
    expect(scoreOf(won, 0, 60)).toBeGreaterThan(scoreOf(won, 0, 90));
    expect(scoreOf(won, 0, 5000)).toBeGreaterThan(scoreOf(lost, 0, 5));
  });
});
