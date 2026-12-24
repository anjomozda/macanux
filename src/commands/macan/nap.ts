import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'nap',
  summary: 'send the cat to bed',
  since: '0.1.0',
  description:
    "Macan sleeps until you wake him up. His energy comes back while he does. To put the machine to sleep as well, use 'sleep'.",
  examples: [{ command: 'nap', note: 'he will not complain' }],
  macan: 'Finally, a good idea.',
  seeAlso: ['wake', 'sleep', 'macan'],
  run({ system, print }) {
    const { macan } = system;
    if (macan.body.get().asleep) {
      print('He is already asleep. He is very good at this.');
      return;
    }
    macan.sleep(true);
    system.events.emit('attention', { kind: 'nap' });
    print('Macan turns around three times and falls asleep.');
  },
});
