import { describe, expect, it } from 'vitest';
import { convert, findUnit, formatAmount, KINDS } from './units.ts';

const turn = (amount: number, from: string, to: string): number =>
  convert(amount, findUnit(from)!, findUnit(to)!);

describe('units', () => {
  it.each([
    ['length', 5, 'mi', 'km', 8.04672],
    ['weight', 1, 'lb', 'g', 453.59237],
    ['temperature', 100, 'f', 'c', 37.777778],
    ['volume', 3, 'cups', 'ml', 709.764709],
    ['speed', 100, 'km/h', 'mph', 62.137119],
    ['area', 1, 'acre', 'm2', 4046.856422],
    ['data', 1, 'GiB', 'MB', 1073.741824],
    ['time', 1, 'week', 'hours', 168],
  ] as const)('of %s: %d %s to %s', (kind, amount, from, to, result) => {
    expect(turn(amount, from, to)).toBeCloseTo(result, 5);
    expect(turn(result, to, from)).toBeCloseTo(amount, 5);
    expect(findUnit(from)!.kind).toBe(kind);
  });

  it('meet where two scales of temperature meet', () => {
    expect(turn(-40, 'c', 'f')).toBe(-40);
    expect(turn(0, 'k', 'c')).toBe(-273.15);
    expect(turn(32, 'f', 'c')).toBe(0);
    expect(turn(212, 'fahrenheit', 'celsius')).toBe(100);
    expect(turn(20, '°C', '°F')).toBe(68);
  });

  it('are known by one, many and the short form', () => {
    for (const [short, ...names] of [
      ['ft', 'foot', 'feet', 'FT', 'Feet'],
      ['in', 'inch', 'inches'],
      ['km', 'kilometre', 'kilometres', 'kilometer', 'kilometers'],
      ['m²', 'm2', 'square metre', 'square  meters', 'sqm'],
      ['fl oz', 'floz', 'fluid ounce', 'fluid ounces'],
      ['mph', 'miles per hour', 'mile per hour'],
    ]) {
      for (const name of names) expect(findUnit(name), name).toBe(findUnit(short!));
    }
    expect(findUnit('parsnip')).toBeUndefined();
    expect(findUnit('')).toBeUndefined();
    expect(findUnit('constructor')).toBeUndefined();
  });

  it('care about capital letters where it makes a difference', () => {
    expect(findUnit('Mb')!.name).toBe('megabit');
    expect(findUnit('MB')!.name).toBe('megabyte');
    expect(findUnit('mb')!.name).toBe('megabyte');
    expect(findUnit('b')!.name).toBe('bit');
    expect(findUnit('B')!.name).toBe('byte');
  });

  it('never share a name', () => {
    const units = Object.values(KINDS).flat();
    for (const unit of units) {
      for (const name of [unit.short, unit.name, unit.plural, ...unit.aliases]) {
        expect(findUnit(name), name).toBe(unit);
      }
    }
  });
});

describe('amounts', () => {
  it.each([
    [8.04672, '8.04672'],
    [37.77777777777, '37.77778'],
    [1073741824, '1,073,741,824'],
    [0.000621371192, '0.000621371'],
    [100, '100'],
    [0, '0'],
    [-0, '0'],
    [-17.7777777, '-17.77778'],
    [0.30000000000000004, '0.3'],
    [999999.99999999, '1,000,000'],
  ])('%d is written as %s', (value, text) => {
    expect(formatAmount(value)).toBe(text);
  });
});
