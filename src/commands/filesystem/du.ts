import { humanSize } from '../../core/text.ts';
import { FsError } from '../../filesystem/errors.ts';
import type { Stat } from '../../filesystem/vfs.ts';
import { UsageError } from '../../terminal/errors.ts';
import { quote } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'du',
  summary: 'show what takes up the space',
  since: '0.2.0',
  description:
    'Adds up the files in a directory and in everything below it. In a pipe the sizes are in bytes, so that du | sort -n shows the largest at the end.',
  args: [{ name: 'path', optional: true, many: true, complete: 'path' }],
  flags: {
    all: { short: 'a', summary: 'list files as well' },
    summarize: { short: 's', summary: 'only the total' },
    'max-depth': {
      short: 'd',
      type: 'number',
      value: 'levels',
      summary: 'do not list deeper ones',
    },
    bytes: { short: 'b', summary: 'exact sizes, on the screen as well' },
  },
  examples: [
    { command: 'du', note: 'here, and in every directory below' },
    { command: 'du -s ~/Documents ~/Projects', note: 'two totals' },
    { command: 'du -a /usr/share | sort -n | tail -3', note: 'the three largest' },
  ],
  macan: 'I take up exactly as much space as I want.',
  seeAlso: ['ls', 'sort', 'tree'],
  run({ args, flags, fs, path, stdout, print, complain, style }) {
    if (flags.summarize && flags['max-depth'] !== undefined) {
      throw new UsageError('--summarize and --max-depth do not go together');
    }
    const deepest = flags.summarize ? 0 : (flags['max-depth'] ?? Number.POSITIVE_INFINITY);
    const exact = flags.bytes || !stdout.isTTY;

    const show = (stat: Stat, size: number, shown: string) => {
      const amount = exact ? String(size) : humanSize(size);
      const name = style.command(
        `${stat.kind === 'dir' ? 'cd' : 'cat'} ${quote(stat.path)}`,
        shown,
      );
      print(`${style.green(exact ? amount : amount.padStart(5))}\t${name}`);
    };
    /** Lists what is inside first, as the sum is only known afterwards. */
    const add = (stat: Stat, shown: string, depth: number): number => {
      if (stat.kind === 'file') {
        if (depth === 0 || (flags.all && depth <= deepest)) show(stat, stat.size, shown);
        return stat.size;
      }
      let size = 0;
      try {
        for (const child of fs.readdir(stat.path)) {
          size += add(child, `${shown.replace(/\/$/, '')}/${child.name}`, depth + 1);
        }
      } catch (error) {
        if (!(error instanceof FsError)) throw error;
        complain(`${shown}: ${error.reason}`);
      }
      if (depth <= deepest) show(stat, size, shown);
      return size;
    };

    for (const name of args.length > 0 ? args : ['.']) {
      try {
        add(fs.stat(path(name)), name, 0);
      } catch (error) {
        if (!(error instanceof FsError)) throw error;
        complain(`${name}: ${error.reason}`);
      }
    }
  },
});
