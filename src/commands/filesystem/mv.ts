import { basename, joinPath } from '../../filesystem/path.ts';
import { UsageError } from '../../terminal/errors.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'mv',
  summary: 'move or rename files and directories',
  since: '0.1.0',
  description:
    'Gives a file a new name, or moves any number of files into a directory. The last argument is always the target.',
  args: [{ name: 'source', many: true, complete: 'path', summary: 'the last one is the target' }],
  flags: { 'no-clobber': { short: 'n', summary: 'do not replace files that exist' } },
  examples: [
    { command: 'mv welcome.txt hello.txt', note: 'rename' },
    { command: 'mv Documents/*.txt Desktop', note: 'move several' },
  ],
  macan: 'You cannot move me. People have tried.',
  seeAlso: ['cp', 'rm'],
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
        const to = fs.isDir(target) ? joinPath(target, basename(from)) : target;
        if (flags['no-clobber'] && fs.exists(to)) return;
        fs.move(from, to);
      });
    }
  },
});
