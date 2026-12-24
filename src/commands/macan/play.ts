import { defineCommand } from '../types.ts';
import { effectLines } from './_card.ts';

const TOYS: Record<string, { action: string; says: readonly string[] }> = {
  ball: {
    action: 'You throw the ball. Macan brings it down.',
    says: ['I let you win. No, I did not.', 'Again. I mean, if you want.'],
  },
  laser: {
    action: 'A red dot appears on the wall. Macan forgets everything he knows about physics.',
    says: ['I know it is you. I do not care.', 'One day I will catch it, and then what?'],
  },
  string: {
    action: 'You pull a string across the floor. It does not get far.',
    says: ['Null-terminated.', 'This string is mine now.'],
  },
  mouse: {
    action: 'You move the mouse. Macan moves faster.',
    says: ['You were not using it anyway.', 'Click.'],
  },
};

export default defineCommand({
  name: 'play',
  summary: 'play with the cat',
  since: '0.1.0',
  description:
    'Costs him energy and makes him happy. When he is tired he will tell you. For games that you can play yourself, see help games.',
  args: [{ name: 'toy', optional: true, complete: Object.keys(TOYS) }],
  examples: [
    { command: 'play', note: 'he picks the toy' },
    { command: 'play laser', note: 'you pick it' },
  ],
  macan: 'It is not play. It is training.',
  seeAlso: ['macan', 'pet', 'nap'],
  run({ args, system, print, style, stderr }) {
    const { macan } = system;
    const names = Object.keys(TOYS);
    const name = args[0]?.toLowerCase() ?? names[Math.floor(system.rng() * names.length)]!;
    const toy = Object.hasOwn(TOYS, name) ? TOYS[name] : undefined;
    if (!toy) {
      stderr.write(`Macan does not know how to play with ${name}. Try ${names.join(', ')}.\n`);
      return 1;
    }
    macan.wake();
    if (macan.memory.energy < 15) {
      print('Macan looks at the toy. The toy looks at Macan. Nobody moves.');
      print(`${style.muted('Macan:')} "Too tired. Try 'nap'. I will show you how it is done."`);
      return 1;
    }
    macan.change({ happiness: 8, friendship: 2, energy: -12, hunger: 6 });
    macan.strike('playing', 7);
    system.events.emit('attention', { kind: 'play', item: name });
    print(toy.action);
    for (const line of effectLines({ happiness: 8, friendship: 2 })) print(line);
    print(`${style.muted('Macan:')} "${macan.choose(toy.says)}"`);
    return 0;
  },
});
