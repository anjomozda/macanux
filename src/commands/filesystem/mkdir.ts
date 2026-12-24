import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'mkdir',
  summary: 'create a directory',
  since: '0.1.0',
  args: [{ name: 'directory', many: true, complete: 'directory' }],
  flags: { parents: { short: 'p', summary: 'also create the directories above it' } },
  examples: [
    { command: 'mkdir ideas', note: 'one directory' },
    { command: 'mkdir -p Projects/cat/{src,docs}', note: 'a whole tree at once' },
  ],
  macan: 'If it is big enough for a file, it is big enough for me.',
  seeAlso: ['rmdir', 'touch', 'ls'],
  run(context) {
    for (const name of context.args) {
      attempt(context, name, () =>
        context.fs.mkdir(context.path(name), { parents: context.flags.parents }),
      );
    }
  },
});
