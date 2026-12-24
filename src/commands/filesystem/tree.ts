import { plural } from '../../core/text.ts';
import { FsError } from '../../filesystem/errors.ts';
import type { Stat } from '../../filesystem/vfs.ts';
import { quote } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'tree',
  summary: 'draw a directory as a tree',
  since: '0.1.0',
  args: [{ name: 'directory', optional: true, complete: 'directory' }],
  flags: {
    all: { short: 'a', summary: 'include hidden names' },
    directories: { short: 'd', summary: 'only directories' },
    level: { short: 'L', type: 'number', value: 'depth', summary: 'do not go deeper than this' },
  },
  examples: [
    { command: 'tree', note: 'everything below here' },
    { command: 'tree -L 1 /', note: 'the top of the disk' },
  ],
  macan: 'A tree. I went up. I would like to come down now.',
  seeAlso: ['ls', 'find'],
  run({ args, flags, fs, path, print, style }) {
    const root = args[0] ?? '.';
    const limit = flags.level ?? Number.POSITIVE_INFINITY;
    let directories = 0;
    let files = 0;

    const visit = (parent: string, prefix: string, depth: number) => {
      let entries: Stat[];
      try {
        entries = fs
          .readdir(parent)
          .filter((entry) => flags.all || !entry.name.startsWith('.'))
          .filter((entry) => !flags.directories || entry.kind === 'dir');
      } catch (error) {
        if (!(error instanceof FsError)) throw error;
        print(`${prefix}└── ${style.error(`[${error.reason.toLowerCase()}]`)}`);
        return;
      }
      for (const [index, entry] of entries.entries()) {
        const last = index === entries.length - 1;
        const branch = style.muted(`${prefix}${last ? '└── ' : '├── '}`);
        if (entry.kind === 'dir') {
          directories++;
          print(branch + style.command(`cd ${quote(entry.path)}`, style.bright(`${entry.name}/`)));
          if (depth < limit) visit(entry.path, `${prefix}${last ? '    ' : '│   '}`, depth + 1);
        } else {
          files++;
          print(branch + style.command(`cat ${quote(entry.path)}`, entry.name));
        }
      }
    };

    const top = path(root);
    if (!fs.isDir(top)) {
      throw new FsError(fs.exists(top) ? 'ENOTDIR' : 'ENOENT', root);
    }
    print(style.bright(root));
    visit(top, '', 1);
    print();
    const counts = [plural(directories, 'directory', 'directories')];
    if (!flags.directories) counts.push(plural(files, 'file'));
    print(style.muted(counts.join(', ')));
  },
});
