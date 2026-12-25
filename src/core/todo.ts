/** One line in the format of todo.txt, https://github.com/todotxt/todo.txt */
export interface Task {
  done: boolean;
  /** A to Z. */
  priority?: string;
  /** Without the dates and the priority. */
  text: string;
  /** 2026-01-31 */
  due?: string;
}

const DATE = String.raw`\d{4}-\d{2}-\d{2}`;
const OPEN = new RegExp(String.raw`^(?:\(([A-Z])\) )?(${DATE} )?(.*)$`, 's');
const DONE = new RegExp(String.raw`^x (?:${DATE} ){0,2}(.*)$`, 's');
const DUE = /(?:^|\s)due:(\S+)/;
const PRIORITY = /(?:^|\s)pri:([A-Z])(?=\s|$)/;

const dayNumber = (date: string): number => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

/** Whether it looks like 2026-01-31, and is a day that exists. */
export function isDate(text: string): boolean {
  if (!new RegExp(`^${DATE}$`).test(text)) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text);
}

/** Negative when the day has passed. */
export const daysUntil = (date: string, today: string): number =>
  dayNumber(date) - dayNumber(today);

/** What somebody wrote after `due:`, whether it is a date or not. */
export const dueOf = (text: string): string | undefined => DUE.exec(text)?.[1];

export function parseTask(line: string): Task {
  const ticked = DONE.exec(line);
  const [, letter, , rest = ''] = OPEN.exec(line) ?? [];
  let text = ticked ? ticked[1]! : rest;
  let priority = ticked ? undefined : letter;
  if (ticked) {
    priority = PRIORITY.exec(text)?.[1];
    text = text.replace(PRIORITY, '');
  }
  const date = dueOf(text);
  const due = date !== undefined && isDate(date) ? date : undefined;
  if (due) text = text.replace(DUE, '');
  return {
    done: ticked !== null,
    text: text.trim(),
    ...(priority ? { priority } : {}),
    ...(due ? { due } : {}),
  };
}

/** The same line, ticked off. Everything else in it stays as it was written. */
export function finish(line: string, today: string): string {
  const [, priority, created = '', rest = ''] = OPEN.exec(line) ?? [];
  return `x ${today} ${created}${rest}${priority ? ` pri:${priority}` : ''}`;
}

/** What is important first, then what is due. Otherwise the order of the file. */
export const sortTasks = <T extends Task>(tasks: readonly T[]): T[] =>
  tasks.toSorted(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.done ? 0 : compare(a.priority, b.priority) || compare(a.due, b.due)),
  );

/** Nothing comes after everything. */
function compare(a = '~', b = '~'): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
