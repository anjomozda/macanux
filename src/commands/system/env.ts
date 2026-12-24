import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'env',
  summary: 'list the environment variables',
  since: '0.1.0',
  examples: [
    { command: 'env', note: 'all of them' },
    { command: 'env | grep HOME', note: 'one of them' },
  ],
  seeAlso: ['export', 'unset'],
  run({ shell, print, style }) {
    for (const name of [...shell.exported].sort()) {
      const value = shell.vars.get(name);
      if (value !== undefined) print(`${style.green(name)}=${value}`);
    }
  },
});
