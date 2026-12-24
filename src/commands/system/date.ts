import { formatDate } from '../../core/dates.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'date',
  summary: 'print the date and time',
  since: '0.1.0',
  description:
    'Prints the current date and time of your device. A format starts with a plus sign and uses placeholders: %Y year, %m month, %d day, %H hour, %M minute, %S second, %A weekday, %B month name, %V week, %j day of the year, %s seconds since 1970, %F full date, %T full time.',
  args: [{ name: '+format', optional: true, summary: 'how to print it' }],
  flags: { utc: { short: 'u', summary: 'in UTC instead of your time zone' } },
  examples: [
    { command: 'date', note: 'now' },
    { command: 'date +%F', note: 'a date you can sort' },
    { command: 'date "+%A, week %V"', note: 'your own format' },
    { command: 'date -u', note: 'the same moment in UTC' },
  ],
  macan: "It is always nap o'clock somewhere.",
  seeAlso: ['cal', 'uptime'],
  run({ args, flags, system, print }) {
    const format = args[0] ?? '+%a %d %b %Y %T %Z';
    if (!format.startsWith('+')) throw new UsageError('a format starts with "+", like +%F');
    print(formatDate(system.now(), format.slice(1), flags.utc));
  },
});
