import { formatDate } from '../../core/dates.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'time',
  summary: 'print the time, or measure a command',
  since: '0.1.0',
  description:
    'Alone it prints the current time. In front of a command it tells you how long that command took.',
  passthrough: true,
  args: [{ name: 'command', optional: true, many: true, complete: 'command' }],
  examples: [
    { command: 'time', note: 'what time it is' },
    { command: 'time find / -name "*.txt"', note: 'how long something takes' },
  ],
  macan: 'Time to eat. It is always that one.',
  seeAlso: ['date', 'uptime'],
  async run({ args, system, shell, stdin, stdout, stderr, signal, tty, print }) {
    if (args.length === 0) {
      print(formatDate(system.now(), '%T'));
      return 0;
    }
    const start = performance.now();
    const status = await shell.exec(args, {
      stdin,
      stdout,
      stderr,
      signal,
      ...(tty ? { tty } : {}),
    });
    stderr.write(`\nreal  ${((performance.now() - start) / 1000).toFixed(3)}s\n`);
    return status;
  },
});
