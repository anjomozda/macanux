import { FsError } from '../../filesystem/errors.ts';
import { basename, joinPath } from '../../filesystem/path.ts';
import { UsageError } from '../../terminal/errors.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'cp',
  summary: 'copy files and directories',
  since: '0.1.0',
  description:
    'Copies a file to a new name, or any number of files into a directory. The last argument is always the target.',
  args: [{ name: 'source', many: true, complete: 'path', summary: 'the last one is the target' }],
  flags: {
    recursive: { short: 'r', summary: 'copy directories with everything in them' },
    'no-clobber': { short: 'n', summary: 'do not replace files that exist' },
  },
  examples: [
    { command: 'cp welcome.txt copy.txt', note: 'a second one' },
    { command: 'cp -r Projects/hello Desktop', note: 'a whole directory' },
  ],
  macan: 'One of me is enough.',
  seeAlso: ['mv', 'rm', 'ls'],
  run(context) {
    const { args, flags, fs, path } = context;
    if (args.length < 2) throw new UsageError('needs a source and a target');
    const target = path(args.at(-1)!);
    const names = args.slice(0, -1);
    if (names.length > 1 && !fs.isDir(target))
      throw new UsageError('the target must be a directory');
    for (const name of names) {
      attempt(context, name, () => {
        const from = path(name);
        if (fs.isDir(from) && !flags.recursive) {
          context.complain(`${name}: is a directory. Use -r to copy it`);
          return;
        }
        const to = fs.isDir(target) ? joinPath(target, basename(from)) : target;
        if (from === to) throw new FsError('EEXIST', to);
        if (flags['no-clobber'] && fs.exists(to)) return;
        fs.copy(from, to);
      });
    }
  },
});
