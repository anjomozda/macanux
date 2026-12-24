import { humanDuration, plural } from '../../core/text.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'uptime',
  summary: 'print how long the machine has been awake',
  since: '0.1.0',
  flags: { pretty: { short: 'p', summary: 'only the duration' } },
  examples: [
    { command: 'uptime', note: 'since the last boot' },
    { command: 'uptime -p', note: 'only the duration' },
  ],
  macan: 'Uptime is just a nap that nobody interrupted.',
  seeAlso: ['date', 'reboot'],
  run({ flags, system, print }) {
    const up = `up ${humanDuration(system.uptime)}`;
    if (flags.pretty) {
      print(up);
      return;
    }
    const time = new Date(system.now()).toTimeString().slice(0, 8);
    print(`${time} ${up}, 1 user, 1 cat, ${plural(system.stats.get('boots'), 'boot')} so far`);
  },
});
