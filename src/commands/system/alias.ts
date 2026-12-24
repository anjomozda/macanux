import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'alias',
  summary: 'give a command a shorter name',
  since: '0.1.0',
  description:
    'Without an argument it lists your aliases. An alias lasts as long as this tab. Put the line into ~/.bashrc to have it in every new one.',
  args: [{ name: 'name=command', optional: true, many: true }],
  examples: [
    { command: "alias gs='grep -rn'", note: 'create one' },
    { command: 'alias', note: 'list them' },
    { command: 'echo "alias c=\'clear\'" >> ~/.bashrc', note: 'keep one for good' },
  ],
  macan: 'You may call me many things. I answer to none of them.',
  seeAlso: ['unalias', 'export'],
  run({ args, shell, print, stderr }) {
    const show = (name: string, value: string) =>
      print(`alias ${name}='${value.replaceAll("'", `'\\''`)}'`);
    if (args.length === 0) {
      for (const [name, value] of [...shell.aliases].sort()) show(name, value);
      return 0;
    }
    let status = 0;
    for (const arg of args) {
      const split = arg.indexOf('=');
      if (split === -1) {
        const value = shell.aliases.get(arg);
        if (value !== undefined) show(arg, value);
        else {
          stderr.write(`alias: there is no alias called ${arg}\n`);
          status = 1;
        }
        continue;
      }
      const name = arg.slice(0, split);
      if (!/^[^\s'"$|;&<>\\/]+$/.test(name)) throw new UsageError(`"${name}" cannot be a name`);
      shell.aliases.set(name, arg.slice(split + 1));
    }
    return status;
  },
});
