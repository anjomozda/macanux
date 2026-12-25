import { basename, HOME } from '../../filesystem/path.ts';
import type { FileSystem } from '../../filesystem/vfs.ts';
import { UsageError } from '../../terminal/errors.ts';
import { table, visibleWidth } from '../../terminal/layout.ts';
import { quote } from '../_files.ts';
import { defineCommand } from '../types.ts';

const PLACE = `${HOME}/Documents/notes`;
const LONGEST = 80;

const nameOf = (file: string): string => basename(file).replace(/\.txt$/, '');

/** What somebody typed, as a file name that is safe in every shell and on every disk. */
const slugOf = (words: string): string =>
  words
    .normalize('NFC')
    .toLowerCase()
    .replace(/\.txt$/, '')
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-')
    .slice(0, LONGEST)
    .replace(/^[-.]+|[-.]+$/g, '');

/** Paths of all notes, the one that was changed last first. */
const notesIn = (fs: FileSystem): string[] =>
  fs.isDir(PLACE)
    ? fs
        .readdir(PLACE)
        .filter(({ kind, path }) => kind === 'file' && !basename(path).startsWith('.'))
        .toSorted((a, b) => b.mtime - a.mtime || a.path.localeCompare(b.path))
        .map(({ path }) => path)
    : [];

const linesOf = (fs: FileSystem, file: string): string[] =>
  fs
    .readText(file)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

export default defineCommand({
  name: 'notes',
  summary: 'write down everything else',
  since: '0.3.0',
  description:
    'With a name it opens that note in the editor, new or not. Without one it lists all of them with their first line, the newest first. Every note is a file in ~/Documents/notes, so grep, cp and rm work too. In a pipe it prints the note.',
  args: [
    {
      name: 'name',
      optional: true,
      many: true,
      summary: 'as many words as you like',
      complete: ({ fs }) => notesIn(fs).map(nameOf),
    },
  ],
  flags: {
    find: { short: 'f', type: 'string', value: 'text', summary: 'search in all notes' },
  },
  examples: [
    { command: 'notes fish recipes', note: 'write or read one', interactive: true },
    { command: 'notes', note: 'what is there' },
    { command: 'notes --find tuna', note: 'where was that?', status: 1 },
  ],
  macan: 'I do not write things down. I remember, and I wait.',
  seeAlso: ['todo', 'nano', 'grep'],
  async run({ args, flags, fs, print, complain, style, columns, tty, signal }) {
    const files = notesIn(fs);
    const link = (file: string) => style.command(`notes ${quote(nameOf(file))}`, nameOf(file));

    if (flags.find !== undefined) {
      const words = [flags.find, ...args].join(' ').trim();
      if (words === '') throw new UsageError('what are you looking for?');
      const wanted = words.toLowerCase();
      const mark = (line: string) => {
        const at = line.toLowerCase().indexOf(wanted);
        if (at === -1) return line;
        const end = at + wanted.length;
        return line.slice(0, at) + style.bright(line.slice(at, end)) + line.slice(end);
      };
      const rows = files.flatMap((file) => {
        const lines = linesOf(fs, file);
        const hits = lines.filter((line) => line.toLowerCase().includes(wanted));
        if (hits.length === 0 && nameOf(file).toLowerCase().includes(wanted)) {
          return [[link(file), lines[0] ?? '']];
        }
        return hits.map((line) => [link(file), mark(line)]);
      });
      for (const line of table(rows, { width: tty?.columns })) print(line);
      if (rows.length > 0) return 0;
      complain(`nothing mentions ${words}`);
      return 1;
    }

    if (args.length === 0) {
      if (files.length === 0) print('No notes yet. Write one with: notes fish recipes');
      const widest = Math.max(0, ...files.map((file) => visibleWidth(nameOf(file))));
      const room = Math.max(14, columns - widest - 2);
      const rows = files.map((file) => {
        const first = linesOf(fs, file)[0] ?? '';
        return [link(file), first.length > room ? `${first.slice(0, room - 3)}...` : first];
      });
      for (const line of table(rows, { width: tty?.columns })) print(line);
      return 0;
    }

    const words = args.join(' ').trim();
    const slug = slugOf(words);
    if (slug === '') throw new UsageError('a name needs at least one letter or number');
    const file = files.find((known) => basename(known) === words) ?? `${PLACE}/${slug}.txt`;
    if (tty) {
      fs.mkdir(PLACE, { parents: true });
      await tty.open('nano', { file, fs }, signal);
      return 0;
    }
    if (fs.exists(file)) {
      print(fs.readText(file).replace(/\n$/, ''));
      return 0;
    }
    complain(`there is no note called ${words}`);
    return 1;
  },
});
