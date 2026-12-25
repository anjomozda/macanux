import { formatDate } from '../../core/dates.ts';
import { humanSize, plural } from '../../core/text.ts';
import { formatMode, type Stat } from '../../filesystem/vfs.ts';
import { UsageError } from '../../terminal/errors.ts';
import { table } from '../../terminal/layout.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

const octal = ({ mode }: Stat): string => (mode & 0o777).toString(8).padStart(3, '0');
const seconds = (time: number): string => String(Math.floor(time / 1000));
const DATE = '%F %T %z';

const typeOf = ({ kind, device, size }: Stat): string =>
  kind === 'dir' ? 'directory' : device ? 'device' : size === 0 ? 'empty file' : 'file';

const LETTERS: Readonly<Record<string, readonly [meaning: string, read: (stat: Stat) => string]>> =
  {
    s: ['size in bytes', ({ size }) => String(size)],
    F: ['type', typeOf],
    a: ['permissions as a number', octal],
    A: ['permissions as letters', ({ kind, mode }) => formatMode(kind, mode)],
    U: ['owner', ({ owner }) => owner],
    G: ['group', ({ group }) => group],
    y: ['when it was changed', ({ mtime }) => formatDate(mtime, DATE)],
    Y: ['the same in seconds since 1970', ({ mtime }) => seconds(mtime)],
    w: ['when it was made', ({ birth }) => formatDate(birth, DATE)],
    W: ['the same in seconds since 1970', ({ birth }) => seconds(birth)],
  };

export default defineCommand({
  name: 'stat',
  summary: 'tell everything there is to know about a file',
  since: '0.2.0',
  description: [
    'Shows type, size, permissions, owner and dates. With --format it prints only what you ask for, which is meant for scripts:',
    '',
    '%n: the name, as you typed it',
    ...Object.entries(LETTERS).map(([letter, [meaning]]) => `%${letter}: ${meaning}`),
  ].join('\n'),
  args: [{ name: 'file', many: true, complete: 'path' }],
  flags: {
    format: { short: 'c', type: 'string', value: 'text', summary: 'print this, with %-letters' },
  },
  examples: [
    { command: 'stat welcome.txt', note: 'the whole truth' },
    { command: 'stat --format "%a %n" ~/Projects/hello/*', note: 'permissions of many files' },
    { command: 'stat -c %s /etc/motd', note: 'only the size' },
  ],
  macan: 'You can also stat me. Size: just right.',
  seeAlso: ['ls', 'chmod'],
  run(context) {
    const { args, flags, fs, path, print, style } = context;
    const { format } = flags;

    const fill = (stat: Stat, name: string): string =>
      format!.replace(/%(.?)/gsu, (_, letter: string) => {
        if (letter === '%') return '%';
        if (letter === 'n') return name;
        const known = Object.hasOwn(LETTERS, letter) ? LETTERS[letter] : undefined;
        if (!known) {
          const letters = ['n', ...Object.keys(LETTERS)].map((key) => `%${key}`);
          throw new UsageError(`%${letter} means nothing here. There are ${letters.join(' ')}`);
        }
        return known[1](stat);
      });

    let first = true;
    for (const name of args) {
      let stat: Stat | undefined;
      attempt(context, name, () => void (stat = fs.stat(path(name))));
      if (!stat) continue;
      if (format !== undefined) {
        print(fill(stat, name));
        continue;
      }
      if (!first) print();
      first = false;
      const { size, kind, mode, owner, group, mtime, birth } = stat;
      const exact = size >= 1024 ? ` (${humanSize(size)})` : '';
      const rows = [
        ['Path', stat.path],
        ['Type', typeOf(stat)],
        ['Size', `${plural(size, 'byte')}${exact}`],
        ['Permissions', `${formatMode(kind, mode)} (${octal(stat)})`],
        ['Owner', `${owner}, group ${group}`],
        ['Changed', formatDate(mtime, DATE)],
        ['Made', formatDate(birth, DATE)],
      ];
      for (const line of table(rows.map(([label, value]) => [style.muted(label!), value!]))) {
        print(line);
      }
    }
  },
});
