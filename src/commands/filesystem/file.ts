import { belies, identify, type FileType } from '../../filesystem/filetype.ts';
import { table } from '../../terminal/layout.ts';
import { attempt, textOf } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'file',
  summary: 'find out what a file really is',
  since: '0.2.0',
  description:
    'Looks at the content and not at the name, because anybody can call a picture notes.txt. Knows pictures, archives, documents, scripts, JSON, tables and plain text.',
  args: [{ name: 'file', many: true, complete: 'path' }],
  flags: {
    mime: { short: 'i', summary: 'the type in the way that programs write it' },
    brief: { short: 'b', summary: 'leave out the names' },
  },
  examples: [
    { command: 'file welcome.txt', note: 'just as it says' },
    { command: 'file ~/Documents/* ~/Projects/hello/*', note: 'several at once' },
    { command: 'file --brief --mime /dev/null', note: 'for a script' },
  ],
  macan: 'I look at the box and not at the label. Then I sit in it.',
  seeAlso: ['stat', 'ls', 'cat'],
  run(context) {
    const { args, flags, fs, path, print, style, shell, system } = context;
    const rows: string[][] = [];
    for (const name of args) {
      attempt(context, name, () => {
        const { kind, device } = fs.stat(path(name));
        let type: FileType;
        if (kind === 'dir') type = { name: 'directory', mime: 'inode/directory' };
        else if (device) type = { name: 'device', mime: 'inode/chardevice' };
        else {
          const data = fs.readBytes(path(name));
          type = identify(data, textOf(data));
          if (shell.interactive && belies(name, type.mime)) {
            system.events.emit('disguise', { path: path(name) });
          }
        }
        const answer = flags.mime ? type.mime : type.name;
        rows.push(flags.brief ? [answer] : [`${name}:`, style.green(answer)]);
      });
    }
    for (const line of table(rows)) print(line);
  },
});
