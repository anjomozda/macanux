import { humanSize } from '../../core/text.ts';
import { FsError } from '../../filesystem/errors.ts';
import { joinPath } from '../../filesystem/path.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

const decoder = new TextDecoder('utf-8', { fatal: true });

/** Text is stored as text, so that grep and friends can work with it. */
const asText = (data: Uint8Array): string | undefined => {
  try {
    const text = decoder.decode(data);
    return text.includes('\0') ? undefined : text;
  } catch {
    return undefined;
  }
};

export default defineCommand({
  name: 'upload',
  summary: 'bring files from your real computer',
  since: '0.1.0',
  description:
    'Opens the file chooser of your browser and copies what you pick into a directory. The files go nowhere else.',
  args: [{ name: 'directory', optional: true, complete: 'directory' }],
  examples: [{ command: 'upload ~/Downloads', note: 'choose files', interactive: true }],
  macan: 'New things. Let me smell them first.',
  seeAlso: ['download', 'backup'],
  async run(context) {
    const { args, fs, path, system, signal, print } = context;
    const target = path(args[0] ?? '.');
    if (!fs.isDir(target)) throw new FsError('ENOTDIR', args[0] ?? '.');
    const files = await system.host.pick({ many: true }, signal);
    if (files.length === 0) {
      print('No file was chosen.');
      return;
    }
    for (const file of files) {
      const name = file.name.replaceAll('/', '_');
      const done = attempt(context, name, () =>
        fs.writeFile(joinPath(target, name), asText(file.data) ?? file.data),
      );
      if (done) print(`${name}  ${humanSize(file.data.length)}`);
    }
  },
});
