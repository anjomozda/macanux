import { FsError } from '../../filesystem/errors.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'rmdir',
  summary: 'remove an empty directory',
  since: '0.1.0',
  args: [{ name: 'directory', many: true, complete: 'directory' }],
  examples: [{ command: 'mkdir box && rmdir box', note: 'a box, briefly' }],
  macan: 'It was not empty. I was going to sit in it.',
  seeAlso: ['mkdir', 'rm'],
  run(context) {
    const { fs, path } = context;
    for (const name of context.args) {
      attempt(context, name, () => {
        const target = path(name);
        if (fs.isFile(target)) throw new FsError('ENOTDIR', target);
        fs.remove(target);
      });
    }
  },
});
