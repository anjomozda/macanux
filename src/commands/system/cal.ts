import { clockOf, MONTHS } from '../../core/dates.ts';
import { UsageError } from '../../terminal/errors.ts';
import type { Style } from '../../terminal/ansi.ts';
import { pad } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

const WIDTH = 20;

export default defineCommand({
  name: 'cal',
  summary: 'show a calendar',
  since: '0.1.0',
  description:
    'Shows the current month with today marked. Weeks start on Monday. One number is a month, a number above 12 is a whole year.',
  args: [
    { name: 'month', optional: true, summary: '1 to 12, or a year' },
    { name: 'year', optional: true },
  ],
  flags: { sunday: { short: 's', summary: 'weeks start on Sunday' } },
  examples: [
    { command: 'cal', note: 'this month' },
    { command: 'cal 12 2027', note: 'a certain month' },
    { command: 'cal 2027', note: 'a whole year' },
  ],
  macan: 'Every day has a box. I like boxes.',
  seeAlso: ['date'],
  run({ args, flags, system, print, style, columns }) {
    const today = clockOf(system.now());
    const numbers = args.map(Number);
    if (numbers.some((n) => !Number.isInteger(n) || n < 1 || n > 9999)) {
      throw new UsageError('month and year must be whole numbers');
    }
    const [first, second] = numbers;
    if (first !== undefined && first > 12 && second !== undefined) {
      throw new UsageError(`there is no month ${first}`);
    }
    const show = (year: number, month: number) =>
      monthLines(year, month, today, flags.sunday ? 0 : 1, style);

    if (first !== undefined && first > 12) {
      const perRow = Math.max(1, Math.min(3, Math.floor((columns + 3) / (WIDTH + 3))));
      print(style.bright(pad(String(first), (perRow * (WIDTH + 3)) / 2 + 2, 'right')));
      for (let month = 0; month < 12; month += perRow) {
        const row = Array.from({ length: perRow }, (_, i) => show(first, month + i));
        const height = Math.max(...row.map((lines) => lines.length));
        for (let line = 0; line < height; line++) {
          print(
            row
              .map((lines) => pad(lines[line] ?? '', WIDTH))
              .join('   ')
              .trimEnd(),
          );
        }
      }
      return;
    }
    for (const line of show(second ?? today.year, (first ?? today.month + 1) - 1)) print(line);
  },
});

function monthLines(
  year: number,
  month: number,
  today: { year: number; month: number; day: number },
  weekStart: 0 | 1,
  style: Style,
): string[] {
  const title = `${MONTHS[month]!} ${year}`;
  const names = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const head = names.map((_, i) => names[(i + weekStart) % 7]!);
  const firstDay = new Date(0);
  firstDay.setUTCFullYear(year, month, 1);
  const offset = (firstDay.getUTCDay() - weekStart + 7) % 7;
  const last = new Date(firstDay);
  last.setUTCFullYear(year, month + 1, 0);
  const cells = [
    ...Array.from({ length: offset }, () => '  '),
    ...Array.from({ length: last.getUTCDate() }, (_, i) => {
      const text = String(i + 1).padStart(2);
      const isToday = today.year === year && today.month === month && today.day === i + 1;
      return isToday ? style.inverse(text) : text;
    }),
  ];
  const lines = [
    style.bright(' '.repeat(Math.floor((WIDTH - title.length) / 2)) + title),
    style.muted(head.join(' ')),
  ];
  for (let i = 0; i < cells.length; i += 7) lines.push(cells.slice(i, i + 7).join(' '));
  return lines;
}
