import { formatDate } from '../../core/dates.ts';
import { humanSize, plural } from '../../core/text.ts';
import { createArchive } from '../../filesystem/archive.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'backup',
  summary: 'pack the whole disk into one file',
  since: '0.1.0',
  description:
    'Saves everything on the disk as one JSON file, as a download or, with a path, on the disk itself. Your files live only in this browser, so do this now and then.',
  args: [
    {
      name: 'file',
      optional: true,
      complete: 'path',
      summary: 'keep it here instead of downloading it',
    },
  ],
  examples: [
    { command: 'backup', note: 'as a download' },
    { command: 'backup ~/before.json', note: 'as a file on this disk' },
  ],
  macan: 'I have eight of these. They are called lives.',
  seeAlso: ['restore', 'download'],
  run({ args, fs, path, system, print }) {
    const now = system.now();
    const text = createArchive(fs, now);
    const size = `${plural(fs.records().length, 'entry', 'entries')}, ${humanSize(text.length)}`;
    if (args[0] !== undefined) {
      fs.writeFile(path(args[0]), text);
      print(`${args[0]}: ${size}`);
      return;
    }
    const name = `macanux-backup-${formatDate(now, '%F')}.json`;
    system.host.save(name, new TextEncoder().encode(text));
    print(`${name} is on its way to your downloads (${size})`);
  },
});
