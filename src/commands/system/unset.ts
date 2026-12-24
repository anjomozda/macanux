import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'unset',
  summary: 'remove a variable',
  since: '0.1.0',
  args: [{ name: 'name', many: true, complete: 'variable' }],
  examples: [{ command: 'unset NAME', note: 'forget a variable' }],
  seeAlso: ['export', 'env'],
  run({ args, shell }) {
    for (const name of args) {
      shell.vars.delete(name);
      shell.exported.delete(name);
    }
  },
});
