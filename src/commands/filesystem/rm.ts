import { isInside } from '../../filesystem/path.ts';
import { moveToTrash, TRASH } from '../../filesystem/trash.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'rm',
  summary: 'remove files and directories',
  since: '0.1.0',
  description:
    "Moves things to the trash, where 'trash restore' finds them again. With --forever they are gone at once.",
  args: [{ name: 'path', many: true, complete: 'path' }],
  flags: {
    recursive: { short: 'r', summary: 'remove directories with everything in them' },
    force: { short: 'f', summary: 'do not complain about things that do not exist' },
    forever: { summary: 'skip the trash' },
  },
  examples: [
    { command: 'touch old.txt && rm old.txt', note: 'to the trash' },
    { command: 'rm -r Projects/hello', note: 'a directory' },
    { command: 'trash restore hello', note: 'and back again', status: 1 },
  ],
  macan: 'I push things off tables. You use a command. We are not so different.',
  seeAlso: ['trash', 'rmdir'],
  run(context) {
    const { args, flags, fs, path, complain, cwd } = context;
    for (const name of args) {
      const target = path(name);
      if (target === '/') {
        complain('/: I live here. - Macan');
        continue;
      }
      if (isInside(target, cwd)) {
        complain(`${name}: you are standing on it`);
        continue;
      }
      if (flags.force && !fs.exists(target)) continue;
      if (fs.isDir(target) && !flags.recursive) {
        complain(`${name}: is a directory. Use -r to remove it`);
        continue;
      }
      attempt(context, name, () => {
        // Only things that belong to you fit into your trash.
        if (flags.forever || isInside(TRASH, target) || fs.stat(target).owner !== fs.actor) {
          fs.remove(target, { recursive: true });
        } else {
          moveToTrash(fs, target);
        }
      });
    }
  },
});
