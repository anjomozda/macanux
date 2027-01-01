import { humanDuration } from '../../core/text.ts';
import { CATNIP_LINES } from '../../mascot/catnip.ts';
import { defineCommand } from '../types.ts';
import { effectLines } from './_card.ts';

const EFFECT = { happiness: 15, friendship: 3, energy: -20 };

export default defineCommand({
  name: 'catnip',
  summary: 'open the jar, and stand back',
  since: '0.2.0',
  description:
    'Macan is not himself for a minute. He runs, he rolls, and he is not available for sensible conversations. After that he has to sleep. There are at most two portions in an hour, for his own good.',
  examples: [
    { command: 'catnip', note: 'you have been warned' },
    { command: 'catnip && mood', note: 'how is he?' },
  ],
  macan: 'I can stop whenever I want.',
  seeAlso: ['feed', 'play', 'nap', 'mood'],
  run({ system, print, style }) {
    const { macan } = system;
    const { asleep } = macan.body.get();
    const wait = macan.catnip(EFFECT);
    if (wait > 0) {
      print('The jar stays closed. Two portions in an hour are enough, for his own good.');
      print(`The next one is possible in ${humanDuration(Math.ceil(wait / 60) * 60)}.`);
      return 1;
    }
    system.events.emit('attention', { kind: 'catnip' });
    print(
      asleep
        ? 'You open the jar. Macan was asleep. Macan is not asleep any more.'
        : 'You open the jar. Macan disappears in it up to his ears.',
    );
    for (const line of effectLines(EFFECT)) print(line);
    print(`${style.muted('Macan:')} "${macan.choose(CATNIP_LINES)}"`);
    return 0;
  },
});
