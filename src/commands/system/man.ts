import { closest } from '../../core/text.ts';
import { table } from '../../terminal/layout.ts';
import { manualPage } from '../manual.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'man',
  summary: 'read the manual page of a command',
  since: '0.1.0',
  description:
    'Shows everything there is to know about a command: what it does, its options and examples you can click. With -k it searches the short descriptions of all commands instead.',
  args: [{ name: 'command', optional: true, complete: 'command' }],
  flags: {
    keyword: { short: 'k', type: 'string', value: 'word', summary: 'search for a word' },
  },
  examples: [
    { command: 'man ls', note: 'the page about ls' },
    { command: 'man -k file', note: 'every command that has to do with files' },
    { command: 'man man', note: 'you are here' },
  ],
  macan: 'Somebody wrote all of this. The least you can do is sit on it.',
  seeAlso: ['help'],
  run({ args, flags, system, shell, stdout, stderr, style, columns, print, tty }) {
    if (flags.keyword !== undefined) {
      const word = flags.keyword.toLowerCase();
      const found = system.commands
        .list()
        .filter(({ name, summary, description = '' }) =>
          `${name} ${summary} ${description}`.toLowerCase().includes(word),
        );
      const rows = found.map(({ name, summary }) => [
        style.command(`man ${name}`, style.green(name)),
        summary,
      ]);
      for (const line of table(rows, { width: tty?.columns })) print(line);
      if (found.length === 0) stderr.write(`man: nothing about "${flags.keyword}"\n`);
      return found.length > 0 ? 0 : 1;
    }
    const name = args[0];
    if (name === undefined) {
      stderr.write('Which manual page do you want? For example: man ls\n');
      return 1;
    }
    const command = system.commands.get(name);
    if (!command) {
      const suggestion = closest(name, system.commands.names());
      stderr.write(
        `man: no manual page for ${name}.${suggestion ? ` There is one for ${suggestion}.` : ''}\n`,
      );
      return 1;
    }
    stdout.write(manualPage(command, style, columns));
    // The page about `man` is no news to somebody who is using it.
    if (shell.interactive && command.name !== 'man') {
      system.events.emit('manual', { name: command.name });
    }
    return 0;
  },
});
