import { basename } from '../../filesystem/path.ts';
import { humanSize } from '../../core/text.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'download',
  summary: 'save a file to your real computer',
  since: '0.1.0',
  description:
    "Hands a file to your browser as an ordinary download. For a whole directory, use 'backup'.",
  args: [{ name: 'file', many: true, complete: 'path' }],
  examples: [{ command: 'download welcome.txt', note: 'take it with you' }],
  macan: 'It leaves the box. Brave.',
  seeAlso: ['upload', 'backup'],
  run(context) {
    const { fs, path, system, print, complain } = context;
    for (const name of context.args) {
      const file = path(name);
      if (fs.isDir(file)) {
        complain(`${name}: is a directory. 'backup' can pack everything`);
        continue;
      }
      attempt(context, name, () => {
        const data = fs.readBytes(file);
        system.host.save(basename(file), data);
        print(`${basename(file)} is on its way to your downloads (${humanSize(data.length)})`);
      });
    }
  },
});
