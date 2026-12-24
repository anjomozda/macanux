import { humanSize } from '../../core/text.ts';
import { FsError } from '../../filesystem/errors.ts';
import { dirname } from '../../filesystem/path.ts';
import { formatMode, type Stat } from '../../filesystem/vfs.ts';
import type { Style } from '../../terminal/ansi.ts';
import { columnize, table, visibleWidth } from '../../terminal/layout.ts';
import { quote } from '../_files.ts';
import { defineCommand } from '../types.ts';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

/** `Jan  9 12:00`, or the year instead of the time for anything older than half a year. */
function shortDate(time: number, now: number): string {
  const date = new Date(time);
  const day = `${MONTHS[date.getMonth()]!} ${String(date.getDate()).padStart(2)}`;
  if (Math.abs(now - time) > 183 * 86_400_000) return `${day}  ${date.getFullYear()}`;
  const clock = [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, '0'));
  return `${day} ${clock.join(':')}`;
}

export default defineCommand({
  name: 'ls',
  summary: 'list files and directories',
  since: '0.1.0',
  description:
    'Lists what is inside a directory, or the files that are named. Names that start with a dot are hidden until you ask for them. When the details do not fit on the screen, the owner and the time of day are left out. On the screen, directories end with a slash and every name can be clicked.',
  args: [{ name: 'path', optional: true, many: true, complete: 'path' }],
  flags: {
    all: { short: 'a', summary: 'also show hidden names' },
    long: { short: 'l', summary: 'permissions, owner, size and date' },
    human: { short: 'h', summary: 'sizes like 1.5K instead of 1536' },
    time: { short: 't', summary: 'newest first' },
    size: { short: 'S', summary: 'largest first' },
    reverse: { short: 'r', summary: 'turn the order around' },
    directory: { short: 'd', summary: 'show the directory itself, not its content' },
    one: { short: '1', summary: 'one name per line' },
  },
  examples: [
    { command: 'ls', note: 'what is here' },
    { command: 'ls -la ~', note: 'everything at home, with details' },
    { command: 'ls -lhS /var/log', note: 'the largest logs first' },
  ],
  macan: 'Some names start with a dot. That means they are mine.',
  seeAlso: ['tree', 'find', 'cd'],
  run({ args, flags, fs, path, print, stdout, style, columns, complain, system, tty }) {
    const files: { stat: Stat; shown: string }[] = [];
    const directories: { stat: Stat; shown: string }[] = [];
    for (const shown of args.length > 0 ? args : ['.']) {
      try {
        const stat = fs.stat(path(shown));
        (stat.kind === 'dir' && !flags.directory ? directories : files).push({ stat, shown });
      } catch (error) {
        if (!(error instanceof FsError)) throw error;
        complain(`${shown}: ${error.reason}`);
      }
    }

    const order = (a: { stat: Stat; shown: string }, b: { stat: Stat; shown: string }): number => {
      const direction = flags.reverse ? -1 : 1;
      const byTime = flags.time ? b.stat.mtime - a.stat.mtime : 0;
      const bySize = flags.size ? b.stat.size - a.stat.size : 0;
      return direction * (byTime || bySize || a.shown.localeCompare(b.shown, 'en'));
    };

    const show = (entries: { stat: Stat; shown: string }[]) => {
      const sorted = [...entries].sort(order);
      const names = sorted.map(({ stat, shown }) => label(stat, shown, style, stdout.isTTY));
      if (flags.long) {
        const cells = sorted.map(({ stat }, i) => ({
          mode: style.muted(formatMode(stat.kind, stat.mode)),
          size: flags.human ? humanSize(stat.size) : String(stat.size),
          date: shortDate(stat.mtime, system.now()),
          owner: stat.owner,
          name: names[i]!,
        }));
        let lines = table(
          cells.map(({ mode, owner, size, date, name }) => [
            mode,
            owner,
            size,
            style.muted(date),
            name,
          ]),
          { align: ['left', 'left', 'right'] },
        );
        if (tty && lines.some((line) => visibleWidth(line) > tty.columns)) {
          lines = table(
            cells.map(({ mode, size, date, name }) => [
              mode,
              size,
              style.muted(date.slice(0, 'Jan  1'.length)),
              name,
            ]),
            { align: ['left', 'right'], gap: 1 },
          );
        }
        for (const line of lines) print(line);
      } else {
        const single = flags.one || !stdout.isTTY;
        for (const line of single ? names : columnize(names, columns)) print(line);
      }
    };

    if (files.length > 0) show(files);
    for (const [index, { stat, shown }] of directories.entries()) {
      if (args.length > 1) {
        if (index > 0 || files.length > 0) print();
        print(`${shown}:`);
      }
      try {
        const entries = fs
          .readdir(stat.path)
          .filter((entry) => flags.all || !entry.name.startsWith('.'))
          .map((entry) => ({ stat: entry, shown: entry.name }));
        if (flags.all) {
          entries.unshift(
            { stat: fs.stat(stat.path), shown: '.' },
            { stat: fs.stat(dirname(stat.path)), shown: '..' },
          );
        }
        show(entries);
      } catch (error) {
        if (!(error instanceof FsError)) throw error;
        complain(`${shown}: ${error.reason}`);
      }
    }
  },
});

function label(stat: Stat, shown: string, style: Style, interactive: boolean): string {
  if (!interactive) return shown;
  if (stat.kind === 'dir') {
    return style.command(`cd ${quote(stat.path)}`, style.bright(style.bold(`${shown}/`)));
  }
  const text = (stat.mode & 0o100) !== 0 ? style.green(shown) : shown;
  return style.command(`cat ${quote(stat.path)}`, text);
}
