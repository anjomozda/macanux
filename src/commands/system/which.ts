import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'which',
  summary: 'show what a name stands for',
  since: '0.1.0',
  description: 'Tells you whether a name is an alias or a command, and where the command lives.',
  args: [{ name: 'name', many: true, complete: 'command' }],
  examples: [
    { command: 'which ls', note: 'where a command lives' },
    { command: 'which fastfetch', note: 'some commands have two names' },
  ],
  seeAlso: ['man', 'alias'],
  run({ args, shell, system, print, complain }) {
    for (const name of args) {
      const alias = shell.aliases.get(name);
      const command = system.commands.get(name);
      if (alias !== undefined) print(`${name}: alias for ${alias}`);
      else if (command && !command.hidden) {
        print(command.name === name ? `/bin/${name}` : `/bin/${command.name} (as ${name})`);
      } else complain(`no ${name} in ${shell.variable('PATH') ?? 'an empty PATH'}`);
    }
  },
});
