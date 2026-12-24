import { tildify } from '../../filesystem/path.ts';
import { FsError } from '../../filesystem/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'cd',
  summary: 'go to another directory',
  since: '0.1.0',
  description:
    'Changes the current directory. Without an argument it brings you home. A single dash returns to where you were before.',
  args: [{ name: 'directory', optional: true, complete: 'directory' }],
  examples: [
    { command: 'cd ~/Documents', note: 'go to your documents' },
    { command: 'cd ..', note: 'one level up' },
    { command: 'cd /tmp && cd -', note: 'there and back again' },
  ],
  macan: 'You go places. I find a warm one and stay.',
  seeAlso: ['pwd', 'ls'],
  run({ args, shell, path, print, stderr }) {
    const typed = args[0] ?? '~';
    const target = typed === '-' ? shell.variable('OLDPWD') : path(typed);
    if (target === undefined) {
      stderr.write('cd: you have not been anywhere else yet\n');
      return 1;
    }
    try {
      shell.changeDirectory(target);
    } catch (error) {
      if (!(error instanceof FsError)) throw error;
      stderr.write(`cd: ${typed}: ${error.reason}\n`);
      return 1;
    }
    if (typed === '-') print(tildify(target, shell.home));
    return 0;
  },
});
