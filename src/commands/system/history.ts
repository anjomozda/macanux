import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'history',
  summary: 'show what you typed before',
  since: '0.1.0',
  description:
    'Lists your last lines with their numbers. !! repeats the last line, !42 repeats line 42 and !gr repeats the last line that started with "gr". A line that starts with a space is not remembered.',
  args: [{ name: 'count', optional: true, summary: 'how many of the last lines to show' }],
  flags: { clear: { short: 'c', summary: 'forget everything' } },
  examples: [
    { command: 'history 10', note: 'the last ten lines' },
    { command: 'history | grep snake', note: 'proof of what you did all day', status: 1 },
    { command: 'history -c', note: 'nobody saw anything' },
  ],
  macan: 'I remember all of it. Clearing it does not help you.',
  run({ args, flags, system, print, style }) {
    if (flags.clear) {
      system.history.clear();
      return;
    }
    const { lines } = system.history;
    const count = args[0] === undefined ? lines.length : Math.max(0, Number(args[0]) || 0);
    const start = Math.max(0, lines.length - count);
    const width = String(lines.length).length;
    for (const [i, line] of lines.slice(start).entries()) {
      print(`${style.muted(String(start + i + 1).padStart(width))}  ${style.command(line)}`);
    }
  },
});
