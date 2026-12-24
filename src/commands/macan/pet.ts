import { defineCommand } from '../types.ts';
import { effectLines } from './_card.ts';

export default defineCommand({
  name: 'pet',
  summary: 'pet the cat',
  since: '0.1.0',
  args: [{ name: 'whom', optional: true, complete: ['macan'] }],
  examples: [
    { command: 'pet', note: 'behind the ears' },
    { command: 'pet macan', note: 'in case there is any doubt' },
  ],
  macan: 'There is a limit. You will know when you have reached it.',
  seeAlso: ['macan', 'feed', 'play'],
  run({ args, system, print, style }) {
    const { macan } = system;
    const whom = args[0]?.toLowerCase() ?? 'macan';
    if (whom !== 'macan') {
      print(`${style.muted('Macan:')} "Who is ${args[0]!}? There is only me."`);
      return 1;
    }
    const asleep = macan.body.get().asleep;
    const welcome = macan.pet();
    system.events.emit('attention', { kind: 'pet' });
    if (!welcome) {
      macan.strike('angry', 6);
      print('Macan has had enough.');
      print('Happiness -3');
      print(
        `${style.muted('Macan:')} "${macan.choose([
          'That was one too many. Give me twenty seconds.',
          'I said a little. Not all of it.',
        ])}"`,
      );
      return 1;
    }
    if (!asleep) macan.strike('happy', 5);
    print(asleep ? 'You pet Macan without waking him up.' : 'You pet Macan.');
    for (const line of effectLines({ happiness: 4, friendship: 1 })) print(line);
    if (!asleep) {
      print(
        `${style.muted('Macan:')} "${macan.choose([
          'Mrrrr.',
          'A little to the left.',
          'I allow this.',
          'Do not stop. I mean, stop. No, go on.',
          'You have warm hands. Finally a feature.',
        ])}"`,
      );
    }
    return 0;
  },
});
