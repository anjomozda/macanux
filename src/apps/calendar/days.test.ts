import { describe, expect, it } from 'vitest';
import {
  addMonths,
  dayOf,
  distance,
  isoOf,
  monthGrid,
  partsOf,
  tasksByDay,
  weekOf,
  weekStartOf,
} from './days.ts';

const day = (text: string): number => {
  const [year = 0, month = 1, date = 1] = text.split('-').map(Number);
  return dayOf(year, month - 1, date);
};
const weeksWith = (month: string, start: number) => {
  const days = monthGrid(day(`${month}-01`), start).map(isoOf);
  return [0, 1, 2, 3, 4, 5].filter((week) =>
    days.slice(week * 7, week * 7 + 7).some((date) => date.startsWith(month)),
  ).length;
};

describe('days', () => {
  it('are numbers that know their date', () => {
    expect(dayOf(1970, 0, 1)).toBe(0);
    expect(partsOf(day('2026-01-09'))).toEqual({ year: 2026, month: 0, day: 9, weekday: 5 });
    expect(isoOf(day('1969-12-31'))).toBe('1969-12-31');
    expect(isoOf(day('0099-03-01')), 'not 1999').toBe('0099-03-01');
  });

  it('know the 29th of February, when there is one', () => {
    expect(isoOf(day('2028-02-28') + 1)).toBe('2028-02-29');
    expect(isoOf(day('2027-02-28') + 1)).toBe('2027-03-01');
    expect(isoOf(day('2100-02-28') + 1)).toBe('2100-03-01');
    expect(isoOf(day('2000-02-28') + 1)).toBe('2000-02-29');
  });

  it('stay between the years 1 and 9999', () => {
    expect(isoOf(addMonths(day('9999-12-31'), 1))).toBe('9999-12-31');
    expect(isoOf(addMonths(day('0001-01-01'), -12))).toBe('0001-01-01');
  });
});

describe('a month', () => {
  it.each([
    ['2027-02', 1, 4],
    ['2026-02', 0, 4],
    ['2026-01', 1, 5],
    ['2026-08', 1, 6],
    ['2026-08', 0, 6],
    ['2028-02', 1, 5],
  ])('%s with weeks from day %i needs %i weeks', (month, start, weeks) => {
    expect(weeksWith(month, start)).toBe(weeks);
  });

  it('always has six rows, so nothing jumps', () => {
    for (let month = 0; month < 48; month++) {
      for (const start of [0, 1, 6]) {
        const first = addMonths(day('2026-01-01'), month);
        const days = monthGrid(first + 11, start);
        expect(days).toHaveLength(42);
        expect(partsOf(days[0]!).weekday).toBe(start);
        expect(days.indexOf(first), 'it begins in the first row').toBeLessThan(7);
        expect(days.indexOf(first)).toBeGreaterThanOrEqual(0);
        expect(days).toContain(addMonths(first, 1) - 1);
        expect(new Set(days.map((each, i) => each - i)).size, 'one day after another').toBe(1);
      }
    }
  });

  it('is followed by a shorter one', () => {
    expect(isoOf(addMonths(day('2027-01-31'), 1))).toBe('2027-02-28');
    expect(isoOf(addMonths(day('2028-01-31'), 1))).toBe('2028-02-29');
    expect(isoOf(addMonths(day('2028-02-29'), 12))).toBe('2029-02-28');
    expect(isoOf(addMonths(day('2026-01-15'), -1))).toBe('2025-12-15');
  });
});

describe('a week', () => {
  it('starts where it should', () => {
    expect(weekOf(day('2026-01-09'), 1).map(isoOf)).toEqual([
      '2026-01-05',
      '2026-01-06',
      '2026-01-07',
      '2026-01-08',
      '2026-01-09',
      '2026-01-10',
      '2026-01-11',
    ]);
    expect(isoOf(weekOf(day('2026-01-09'), 0)[0]!)).toBe('2026-01-04');
    expect(isoOf(weekOf(day('2026-01-09'), 6)[0]!)).toBe('2026-01-03');
    expect(isoOf(weekOf(day('2026-01-05'), 1)[0]!)).toBe('2026-01-05');
  });

  it.each([
    ['monday', 'en-US', 1],
    ['sunday', 'sr-RS', 0],
    ['saturday', 'sr-RS', 6],
    ['auto', 'en-US', 0],
    ['auto', 'sr-RS', 1],
    ['auto', 'de', 1],
    ['auto', 'ar-EG', 6],
    ['auto', 'not a language', 1],
  ])('%s with the language %s is day %i', (setting, language, start) => {
    expect(weekStartOf(setting, language)).toBe(start);
  });
});

it('says how far away a day is', () => {
  const today = day('2026-01-09');
  expect([-9, -1, 0, 1, 2, 400].map((days) => distance(today + days, today))).toEqual([
    '9 days ago',
    'yesterday',
    'today',
    'tomorrow',
    'in 2 days',
    'in 400 days',
  ]);
});

it('knows what is due, and forgets what is done', () => {
  const tasks = tasksByDay(
    'b due:2026-01-10\r\n(A) a due:2026-01-10\nx 2026-01-08 old due:2026-01-10\nwhenever\nc due:2026-02-30\n',
  );
  expect([...tasks.keys()]).toEqual([day('2026-01-10')]);
  expect(tasks.get(day('2026-01-10'))?.map(({ text }) => text)).toEqual(['a', 'b']);
});
