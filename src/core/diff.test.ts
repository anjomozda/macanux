import { describe, expect, it } from 'vitest';
import { diff, hunks, type Change } from './diff.ts';
import { randomInt, seededRng } from './random.ts';

const show = (changes: readonly Change<string>[]) =>
  changes
    .map(({ kind, item }) => `${{ same: ' ', removed: '-', added: '+' }[kind]}${item}`)
    .join('');
const cost = (changes: readonly Change<unknown>[]) =>
  changes.filter(({ kind }) => kind !== 'same').length;

/** Slow, obvious, and therefore right: lengths of the longest common part. */
function shortest(a: readonly string[], b: readonly string[]): number {
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      best[i]![j] =
        a[i - 1] === b[j - 1]
          ? best[i - 1]![j - 1]! + 1
          : Math.max(best[i - 1]![j]!, best[i]![j - 1]!);
    }
  }
  return a.length + b.length - 2 * best[a.length]![b.length]!;
}

describe('diff', () => {
  it.each([
    ['', '', ''],
    ['abc', 'abc', ' a b c'],
    ['abc', 'axc', ' a-b+x c'],
    ['abc', '', '-a-b-c'],
    ['', 'ab', '+a+b'],
    ['ab', 'xaby', '+x a b+y'],
  ])('from "%s" to "%s"', (a, b, result) => {
    expect(show(diff([...a], [...b]))).toBe(result);
  });

  it('always leads from one to the other, on the shortest way', () => {
    const rng = seededRng(11);
    for (let round = 0; round < 400; round++) {
      const word = () =>
        Array.from({ length: randomInt(rng, 0, 14) }, () => 'abcd'[randomInt(rng, 0, 3)]!);
      const [a, b] = [word(), word()];
      const changes = diff(a, b);
      expect(changes.filter(({ kind }) => kind !== 'added').map(({ item }) => item)).toEqual(a);
      expect(changes.filter(({ kind }) => kind !== 'removed').map(({ item }) => item)).toEqual(b);
      expect(cost(changes), `${a.join('')} ${b.join('')}`).toBe(shortest(a, b));
      for (const change of changes) {
        if (change.kind === 'same') expect(a[change.a]).toBe(b[change.b]);
      }
    }
  });

  it('is quick with large files', () => {
    const rng = seededRng(12);
    const a = Array.from({ length: 1000 }, (_, i) => `line ${i % 300}`);
    const b = a.flatMap((line) => (rng() < 0.2 ? [] : rng() < 0.2 ? [line, 'new'] : [line]));
    expect(cost(diff(a, b))).toBe(shortest(a, b));
    const many = Array.from({ length: 30_000 }, (_, i) => `a${i}`);
    expect(
      diff(
        many,
        many.map((line) => `${line}!`),
      ),
    ).toHaveLength(60_000);
  });
});

describe('hunks', () => {
  const numbers = Array.from({ length: 30 }, (_, i) => String(i + 1));
  const without = (...gone: string[]) => numbers.filter((line) => !gone.includes(line));

  it('keep what is close together, and leave out the rest', () => {
    const [first, second, ...others] = hunks(diff(numbers, without('5', '10', '25')), 3);
    expect(others).toEqual([]);
    expect(first).toMatchObject({ a: { start: 2, count: 12 }, b: { start: 2, count: 10 } });
    expect(second).toMatchObject({ a: { start: 22, count: 7 }, b: { start: 20, count: 6 } });
    expect(show(second!.changes)).toBe(' 22 23 24-25 26 27 28');
  });

  it('can do without context', () => {
    const found = hunks(diff(numbers, without('5')), 0);
    expect(found).toEqual([
      {
        a: { start: 5, count: 1 },
        b: { start: 4, count: 0 },
        changes: [{ kind: 'removed', item: '5' }],
      },
    ]);
    expect(hunks(diff(numbers, without('5', '6', '8')), 0)).toHaveLength(2);
    expect(hunks(diff(numbers, numbers), 3)).toEqual([]);
  });
});
