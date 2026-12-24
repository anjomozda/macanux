import { plural } from '../../core/text.ts';
import { ArchiveError, readArchive } from '../../filesystem/archive.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'restore',
  summary: 'bring back a backup',
  since: '0.1.0',
  description:
    'Writes the files of a backup back to the disk. Files with the same name are replaced, everything else stays. Without a path it asks for a file from your computer.',
  args: [{ name: 'file', optional: true, complete: 'path' }],
  flags: { yes: { short: 'y', summary: 'do not ask' } },
  examples: [
    { command: 'restore', note: 'choose a file', interactive: true },
    { command: 'backup b.json && restore --yes b.json', note: 'there and back again' },
  ],
  macan: 'Landing on your feet, explained.',
  seeAlso: ['backup', 'reset'],
  async run({ args, flags, fs, path, system, signal, tty, print, stderr }) {
    let text: string;
    if (args[0] !== undefined) {
      text = fs.readText(path(args[0]));
    } else {
      const [file] = await system.host.pick({ accept: '.json,application/json' }, signal);
      if (!file) {
        print('No file was chosen.');
        return 1;
      }
      text = new TextDecoder().decode(file.data);
    }
    let archive: ReturnType<typeof readArchive>;
    try {
      archive = readArchive(text);
    } catch (error) {
      if (!(error instanceof ArchiveError)) throw error;
      stderr.write(`restore: ${error.message}\n`);
      return 1;
    }
    const count = plural(archive.records.length, 'entry', 'entries');
    if (!flags.yes) {
      const question = `Bring back ${count} from ${archive.createdAt.slice(0, 10)}? [y/N] `;
      const answer = await tty?.ask(question, signal);
      if (!/^y(es)?$/i.test(answer?.trim() ?? '')) {
        print('Nothing was changed.');
        return 1;
      }
    }
    fs.asRoot(() => {
      for (const { path: target, kind, data, ...meta } of archive.records) {
        if (kind === 'dir') fs.mkdir(target, { ...meta, parents: true });
        else fs.writeFile(target, data ?? '', meta);
      }
    });
    print(`${count} restored.`);
    return 0;
  },
});
