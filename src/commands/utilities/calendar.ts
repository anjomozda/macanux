import { isDate } from '../../core/todo.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'calendar',
  summary: 'walk through days, weeks and months',
  since: '0.3.0',
  description:
    'Opens on today, or on the date you give it. The arrows move, Enter opens a day, T returns to today, and M, W and D switch between a month, a week and a day. Tasks from "todo" that are due show up on their day. "settings weekStart" decides on which day a week begins.',
  args: [{ name: 'date', optional: true, summary: '2027-01-31, or 2027-01' }],
  examples: [
    { command: 'calendar', note: 'this month', interactive: true },
    { command: 'calendar 2027-03-14', note: 'a certain day', interactive: true },
  ],
  macan: 'I have plans every day. All of them are naps.',
  seeAlso: ['cal', 'todo', 'date', 'settings'],
  async run({ args: [text], tty, stderr, signal }) {
    const date = text !== undefined && /^\d{4}-\d{2}$/.test(text) ? `${text}-01` : text;
    if (date !== undefined && (!isDate(date) || date < '0001')) {
      throw new UsageError(`"${text}" is not a date like 2027-01-31`);
    }
    if (!tty) {
      stderr.write('calendar: this one needs a screen. To print a month, use cal\n');
      return 1;
    }
    await tty.open('calendar', date === undefined ? {} : { date }, signal);
    return 0;
  },
});
