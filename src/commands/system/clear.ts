import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'clear',
  summary: 'clear the screen',
  since: '0.1.0',
  aliases: ['cls'],
  description: 'Empties the screen. The history of your commands stays. Ctrl+L does the same.',
  examples: [{ command: 'clear', note: 'start over', interactive: true }],
  macan: 'I just organized that.',
  seeAlso: ['reset', 'history'],
  run({ tty, system }) {
    tty?.clear();
    system.events.emit('clear', {});
  },
});
