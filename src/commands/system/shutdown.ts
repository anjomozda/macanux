import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'shutdown',
  summary: 'switch the machine off',
  since: '0.1.0',
  aliases: ['poweroff', 'halt'],
  description: 'Saves everything and switches the machine off. Any key switches it on again.',
  examples: [{ command: 'shutdown', note: 'enough for today', interactive: true }],
  macan: 'Finally. Nap time.',
  seeAlso: ['reboot', 'sleep', 'exit'],
  run: ({ system }) => system.shutdown(),
});
