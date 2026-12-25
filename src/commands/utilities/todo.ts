import { formatDate } from '../../core/dates.ts';
import { plural } from '../../core/text.ts';
import { daysUntil, dueOf, finish, isDate, parseTask, sortTasks } from '../../core/todo.ts';
import type { Task } from '../../core/todo.ts';
import { UsageError } from '../../terminal/errors.ts';
import type { Style } from '../../terminal/ansi.ts';
import { table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

const FILE = '~/todo.txt';

interface Entry extends Task {
  /** The number of its line in the file, which stays the same when others are ticked off. */
  number: number;
}

const entriesOf = (lines: readonly string[]): Entry[] =>
  lines
    .map((line, i) => ({ ...parseTask(line), number: i + 1 }))
    .filter(({ text, due }) => text !== '' || due !== undefined);

function when({ due, done }: Task, today: string, style: Style): string {
  if (!due || done) return '';
  const days = daysUntil(due, today);
  if (days < 0) return style.error(`${plural(-days, 'day')} late`);
  if (days === 0) return style.warning('today');
  if (days === 1) return style.warning('tomorrow');
  if (days < 7) return style.muted(`in ${days} days`);
  return style.muted(formatDate(Date.parse(due), '%d %b %Y', true));
}

function show(entry: Entry, today: string, style: Style): string {
  const { done, priority, text } = entry;
  if (done) return style.muted(`✓ ${text}`);
  const words = [priority ? `${style.bright(`(${priority})`)} ${text}` : text];
  return [...words, when(entry, today, style)].filter(Boolean).join('  ');
}

export default defineCommand({
  name: 'todo',
  summary: 'remember what has to be done',
  since: '0.3.0',
  description: `Without anything it lists what is open: what has a priority first, then what is due. With words it adds a task, "todo done" ticks off by number, and "todo edit" opens the file. Everything is in ${FILE}, one task in each line, in the format of todo.txt, so other tools understand it too. A task with due:2026-01-31 in it says when it is late.`,
  args: [
    {
      name: 'task',
      optional: true,
      many: true,
      summary: 'words of a new task, or done and numbers, or edit',
      complete: ['done', 'edit'],
    },
  ],
  flags: {
    priority: { short: 'p', type: 'string', value: 'letter', summary: 'A is the most important' },
    all: { short: 'a', summary: 'also show what is done' },
  },
  literal: true,
  examples: [
    { command: 'todo buy tuna', note: 'one more thing' },
    { command: 'todo -p A call the vet due:2027-01-31', note: 'important, with a date' },
    { command: 'todo', note: 'what is left' },
    { command: 'todo buy tuna; todo done 1', note: 'tick off number 1' },
    { command: 'todo edit', note: 'change the file yourself', interactive: true },
  ],
  macan: 'My list has one entry. It is you, with a can opener.',
  seeAlso: ['notify', 'nano'],
  async run({ args, flags, fs, path, system, print, complain, style, stderr, tty, signal }) {
    const file = path(FILE);
    const today = formatDate(system.now(), '%F');
    const content = fs.exists(file) ? fs.readText(file) : '';
    const lines = content.split('\n');
    const [action, ...rest] = args;
    const list = (entries: readonly Entry[]) => {
      const rows = entries.map((entry) => {
        const number = String(entry.number);
        return [
          entry.done ? style.muted(number) : style.command(`todo done ${number}`, number),
          show(entry, today, style),
        ];
      });
      for (const line of table(rows, { align: ['right'], width: tty?.columns })) print(line);
    };

    if (action === undefined) {
      const entries = sortTasks(entriesOf(lines));
      const open = entries.filter(({ done }) => !done);
      if (open.length === 0) print('Nothing to do. Macan calls that a good start.');
      list(flags.all ? entries : open);
      return 0;
    }

    if (action === 'edit' && rest.length === 0) {
      if (!tty) {
        stderr.write('todo: edit needs a screen and somebody to type\n');
        return 1;
      }
      await tty.open('nano', { file, fs }, signal);
      return 0;
    }

    if (action === 'done') {
      const wrong = rest.find((number) => !/^\d+$/.test(number));
      if (rest.length === 0) throw new UsageError('which number is done?');
      if (wrong !== undefined) {
        throw new UsageError(
          `"${wrong}" is not a number. To add a task like that, quote all of it`,
        );
      }
      for (const number of new Set(rest.map(Number))) {
        const entry = entriesOf(lines).find((known) => known.number === number);
        if (!entry) complain(`there is no task ${number}`);
        else if (entry.done) complain(`${number} was done already`);
        else {
          const [, line = '', end = ''] = /^(.*?)(\r?)$/s.exec(lines[number - 1]!) ?? [];
          lines[number - 1] = finish(line, today) + end;
          print(`Done: ${entry.text}`);
        }
      }
      const changed = lines.join('\n');
      if (changed !== content) fs.writeFile(file, changed);
      return undefined;
    }

    const text = args.join(' ').trim().replace(/\s+/g, ' ');
    const priority = flags.priority?.toUpperCase();
    const due = dueOf(text);
    if (text === '') throw new UsageError('what has to be done?');
    if (priority !== undefined && !/^[A-Z]$/.test(priority)) {
      throw new UsageError('a priority is one letter, and A is the most important');
    }
    if (due !== undefined && !isDate(due)) {
      throw new UsageError(`"${due}" is not a date like 2026-01-31`);
    }
    if (lines.at(-1) === '') lines.pop();
    lines.push(`${priority ? `(${priority}) ` : ''}${today} ${text}`);
    fs.writeFile(file, `${lines.join('\n')}\n`);
    list(entriesOf(lines).slice(-1));
    return 0;
  },
});
