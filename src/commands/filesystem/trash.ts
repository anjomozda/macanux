import { formatDate } from '../../core/dates.ts';
import { plural } from '../../core/text.ts';
import { tildify } from '../../filesystem/path.ts';
import { emptyTrash, listTrash, restoreFromTrash } from '../../filesystem/trash.ts';
import { table } from '../../terminal/layout.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'trash',
  summary: 'look through the things you removed',
  since: '0.1.0',
  description:
    'Lists what rm has moved away, newest first. An entry is restored by its number or its name, to the place it came from.',
  args: [
    {
      name: 'action',
      optional: true,
      summary: 'list, restore or empty',
      complete: ['list', 'restore', 'empty'],
    },
    { name: 'entry', optional: true, many: true, summary: 'number or name of what to restore' },
  ],
  examples: [
    { command: 'trash', note: 'what is in there' },
    { command: 'rm welcome.txt && trash restore welcome.txt', note: 'changed your mind' },
    { command: 'trash empty', note: 'gone for good' },
  ],
  macan: 'I have checked it. There was a perfectly good box in there.',
  seeAlso: ['rm'],
  run({ args, fs, print, complain, style, shell, system }) {
    const [action = 'list', ...names] = args;
    const entries = listTrash(fs);
    switch (action) {
      case 'list': {
        if (entries.length === 0) {
          print('The trash is empty.');
          return;
        }
        const rows = entries.map((entry) => [
          style.command(`trash restore ${entry.id}`, style.green(entry.id)),
          formatDate(entry.deletedAt, '%d %b %R'),
          tildify(entry.from, shell.home),
        ]);
        for (const line of table(rows, { align: ['right'] })) print(line);
        return;
      }
      case 'restore':
        if (names.length === 0) throw new UsageError('restore what?');
        for (const name of names) {
          const entry = entries.find(({ id, name: file }) => id === name || file === name);
          if (!entry) complain(`there is no ${name} in the trash`);
          else
            print(`${entry.name} is back at ${tildify(restoreFromTrash(fs, entry), shell.home)}`);
        }
        return;
      case 'empty':
        if (entries.length > 0) system.stats.bump('trash.emptied');
        print(`${plural(emptyTrash(fs), 'thing')} gone for good.`);
        return;
      default:
        throw new UsageError(`"${action}" is not list, restore or empty`);
    }
  },
});
