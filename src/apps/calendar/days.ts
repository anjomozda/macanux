import { parseTask, sortTasks, type Task } from '../../core/todo.ts';

/*
 * A day is a number here, counted from 1 January 1970. That makes walking through a calendar plain
 * arithmetic, and neither time zones nor summer time can touch it.
 */

const LENGTH = 86_400_000;
const FIRST = dayOf(1, 0, 1);
const LAST = dayOf(9999, 11, 31);

export interface Parts {
  year: number;
  /** 0 to 11. */
  month: number;
  day: number;
  /** 0 is Sunday. */
  weekday: number;
}

/** Months and days that are too large or too small go on in the next or the last one. */
export function dayOf(year: number, month: number, day: number): number {
  // Date.UTC() would think that the year 99 is 1999.
  return new Date(0).setUTCFullYear(year, month, day) / LENGTH;
}

export function partsOf(day: number): Parts {
  const date = new Date(day * LENGTH);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth(),
    day: date.getUTCDate(),
    weekday: date.getUTCDay(),
  };
}

/** 2026-01-31 */
export const isoOf = (day: number): string => new Date(day * LENGTH).toISOString().slice(0, 10);

/** Keeps a day inside of the years that have four digits. */
export const within = (day: number): number => Math.min(LAST, Math.max(FIRST, day));

/** The same day in another month, or its last one when that month is shorter. */
export function addMonths(day: number, months: number): number {
  const { year, month, day: date } = partsOf(day);
  return within(Math.min(dayOf(year, month + months, date), dayOf(year, month + months + 1, 0)));
}

/** The seven days around a day. Weeks start on `start`, where 0 is Sunday. */
export function weekOf(day: number, start: number): number[] {
  const first = day - ((partsOf(day).weekday - start + 7) % 7);
  return Array.from({ length: 7 }, (_, i) => first + i);
}

/** Six weeks for every month, also for those that need four, so that the screen stays calm. */
export function monthGrid(day: number, start: number): number[] {
  const { year, month } = partsOf(day);
  const [first = 0] = weekOf(dayOf(year, month, 1), start);
  return Array.from({ length: 42 }, (_, i) => first + i);
}

const STARTS: Record<string, number> = { sunday: 0, monday: 1, saturday: 6 };

/** Newer browsers have a function for this, older ones a property, and some have nothing. */
type LocaleWithWeeks = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
};

/** The first day of the week, as somebody wants it or as it is usual in their language. */
export function weekStartOf(setting: string, language: string): number {
  if (setting in STARTS) return STARTS[setting]!;
  try {
    const locale: LocaleWithWeeks = new Intl.Locale(language);
    const { firstDay } = locale.getWeekInfo?.() ?? locale.weekInfo ?? {};
    if (firstDay !== undefined) return firstDay % 7;
    return /^(US|CA|MX|BR|JP|KR|IN|IL|AU)$/.test(locale.maximize().region ?? '') ? 0 : 1;
  } catch {
    return 1;
  }
}

export function distance(day: number, today: number): string {
  const days = day - today;
  if (days === 0) return 'today';
  if (Math.abs(days) === 1) return days > 0 ? 'tomorrow' : 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/** What is still open in a todo.txt, by the day when it is due. */
export function tasksByDay(content: string): Map<number, Task[]> {
  const days = new Map<number, Task[]>();
  for (const task of sortTasks(content.split('\n').map(parseTask))) {
    if (task.done || !task.due) continue;
    const day = Date.parse(task.due) / LENGTH;
    days.set(day, [...(days.get(day) ?? []), task]);
  }
  return days;
}
