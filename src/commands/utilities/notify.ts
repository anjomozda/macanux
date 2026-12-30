import { formatDate } from '../../core/dates.ts';
import { PLAIN } from '../../core/notices.ts';
import { UsageError } from '../../terminal/errors.ts';
import { table } from '../../terminal/layout.ts';
import { readAll } from '../../terminal/streams.ts';
import { defineCommand } from '../types.ts';

const REFUSED = {
  denied: 'the browser says no. You can change that in its settings for this page.',
  default: 'there was no answer. Try again when you have made up your mind.',
  missing: 'this browser has no notifications for this page.',
} as const;

export default defineCommand({
  name: 'notify',
  summary: 'get your own attention',
  since: '0.3.0',
  description:
    'Shows a message in the corner. When you are looking at another page at that moment, it also comes as a notification of the browser, if you have allowed that with --allow. Without a text it sends what comes through a pipe.',
  args: [{ name: 'text', optional: true, many: true }],
  flags: {
    list: { short: 'l', summary: 'the last 20 messages, the newest at the end' },
    allow: { summary: 'let the browser call you when you are somewhere else' },
  },
  examples: [
    { command: 'notify "the tea is ready"', note: 'a message in the corner' },
    { command: 'sleep 1; notify done', note: 'after something that takes its time' },
    { command: 'notify --list', note: 'what you may have missed' },
  ],
  macan: 'I also have something to say. It is about dinner.',
  seeAlso: ['sleep'],
  async run({ args, flags, stdin, stderr, system, print, style, tty }) {
    const { notices } = system;
    if (flags.allow) {
      const answer = await notices.allow();
      if (answer === 'granted') {
        print('Macanux may call you now, but only when you are not looking.');
        return 0;
      }
      stderr.write(`notify: ${REFUSED[answer]} Messages still appear in the corner.\n`);
      return 1;
    }
    if (flags.list) {
      if (notices.recent.length === 0) print('Nobody has called for you.');
      const rows = notices.recent.map(({ time, title, text }) => [
        style.muted(formatDate(time, '%d %b %R')),
        title === PLAIN ? text : `${style.bright(`${title}:`)} ${text}`,
      ]);
      for (const line of table(rows, { width: tty?.columns })) print(line);
      return 0;
    }
    const text = args.length > 0 || stdin.isTTY ? args.join(' ') : await readAll(stdin);
    if (text.trim() === '') throw new UsageError('what is the message?');
    notices.send(text);
    return 0;
  },
});
