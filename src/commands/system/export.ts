import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'export',
  summary: 'set an environment variable',
  since: '0.1.0',
  description:
    'Sets a variable and marks it as part of the environment. It lasts as long as this tab. Put the line into ~/.bashrc to have it everywhere.',
  args: [{ name: 'name=value', optional: true, many: true, complete: 'variable' }],
  examples: [
    { command: 'export NAME=Macan', note: 'set a variable' },
    { command: "export PS1='\\w \\$ '", note: 'a shorter prompt' },
  ],
  seeAlso: ['env', 'unset', 'alias'],
  run({ args, shell, print }) {
    if (args.length === 0) {
      for (const name of [...shell.exported].sort()) {
        print(`export ${name}='${shell.vars.get(name) ?? ''}'`);
      }
      return;
    }
    for (const arg of args) {
      const [, name, , value] = /^([A-Za-z_]\w*)(=(.*))?$/s.exec(arg) ?? [];
      if (name === undefined) throw new UsageError(`"${arg}" is not a valid name`);
      shell.setVariable(name, value ?? shell.vars.get(name) ?? '', true);
    }
  },
});
