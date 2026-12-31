import { formatDuration, parseDuration } from '../../core/duration.ts';
import { formatMoment } from '../../core/timers.ts';
import { UsageError } from '../../terminal/errors.ts';
import { table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

const LONGEST = 366 * 86_400;

/** The first words that are a duration together, and the rest. */
function split(args: readonly string[]): [seconds: number, label: string] {
  for (let count = args.length; count > 0; count--) {
    const seconds = parseDuration(args.slice(0, count).join(' '));
    if (seconds !== undefined) return [seconds, args.slice(count).join(' ')];
  }
  throw new UsageError(`"${args[0]!}" is not a duration. Try 10m, 90s, 1h30m or 1:30:00`);
}

export default defineCommand({
  name: 'timer',
  summary: 'count down, even while you are away',
  since: '0.3.0',
  description:
    'Starts a timer in the background and returns to the prompt. When it ends, a message appears in the corner, and "notify --allow" lets the browser call you as well. Without anything it lists what is running. A number without a unit counts seconds. A timer goes on when you close the page, but nobody can call you then. You will hear about it at the next start.',
  args: [
    { name: 'duration', optional: true, summary: '90, 10m, 1h30m or 1:30:00' },
    { name: 'name', optional: true, many: true, summary: 'what it is for' },
  ],
  flags: {
    cancel: {
      short: 'c',
      type: 'number',
      value: 'number',
      summary: 'stop the one with this number',
    },
  },
  examples: [
    { command: 'timer 10m tea', note: 'ten minutes from now' },
    { command: 'timer 1h30m', note: 'it does not need a name' },
    { command: 'timer', note: 'what is running' },
    { command: 'timer 10m tea; timer --cancel 1', note: 'stop number 1' },
  ],
  macan: 'I do not need one. I know when it is dinner. It is now.',
  seeAlso: ['notify', 'sleep', 'todo'],
  run({ args, flags, system, print, style, stderr, tty }) {
    const { timers } = system;
    const named = (label: string) => (label ? `: ${label}` : '');
    if (flags.cancel !== undefined) {
      const stopped = timers.cancel(flags.cancel);
      if (!stopped) {
        stderr.write(`timer: there is no timer ${flags.cancel}\n`);
        return 1;
      }
      print(`Timer ${stopped.id} is cancelled${named(stopped.label)}`);
      return 0;
    }

    const now = system.now();
    if (args.length > 0) {
      const [seconds, label] = split(args);
      if (seconds <= 0) throw new UsageError('that would be over before it begins');
      if (seconds > LONGEST) throw new UsageError('a year is the longest I can wait');
      const { id, end } = timers.start(seconds, label);
      print(`Timer ${id} ends at ${formatMoment(end, now, '%T')}${named(label)}`);
      return 0;
    }

    const { running } = timers;
    if (running.length === 0) print('No timer is running. Time does it anyway.');
    const rows = running.map(({ id, end, label }) => [
      style.command(`timer --cancel ${id}`, String(id)),
      style.bright(formatDuration(Math.ceil((end - now) / 1000))),
      style.muted(formatMoment(end, now, '%T')),
      label,
    ]);
    const align = ['right', 'right'] as const;
    for (const line of table(rows, { align, width: tty?.columns })) print(line);
    return 0;
  },
});
