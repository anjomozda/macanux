import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'unalias',
  summary: 'remove an alias',
  since: '0.1.0',
  args: [{ name: 'name', optional: true, many: true }],
  flags: { all: { short: 'a', summary: 'remove all of them' } },
  examples: [{ command: 'alias x=ls && unalias x', note: 'made and forgotten' }],
  seeAlso: ['alias'],
  run({ args, flags, shell, complain }) {
    if (flags.all) shell.aliases.clear();
    for (const name of args) {
      if (!shell.aliases.delete(name)) complain(`there is no alias called ${name}`);
    }
  },
});
