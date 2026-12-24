import { FsError } from '../../filesystem/errors.ts';
import { dirname } from '../../filesystem/path.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'nano',
  summary: 'edit a text file',
  since: '0.1.0',
  aliases: ['edit'],
  description:
    'A small editor. Ctrl+S saves, Ctrl+X leaves, Ctrl+F searches. If you leave without saving, it asks.',
  args: [{ name: 'file', complete: 'path' }],
  examples: [
    { command: 'nano notes.txt', note: 'write something', interactive: true },
    { command: 'nano ~/.bashrc', note: 'make the shell yours', interactive: true },
  ],
  macan: 'jjjjjjjjjjjjjjjj;;;; (I walked over the keyboard. Keep it.)',
  seeAlso: ['cat', 'less', 'touch'],
  async run({ args, fs, path, tty, stderr, signal }) {
    if (!tty) {
      stderr.write('nano: needs a screen and somebody to type\n');
      return 1;
    }
    const file = path(args[0]!);
    if (fs.isDir(file)) throw new FsError('EISDIR', args[0]!);
    if (!fs.isDir(dirname(file))) throw new FsError('ENOENT', dirname(file));
    await tty.open('nano', { file, fs }, signal);
    return 0;
  },
});
