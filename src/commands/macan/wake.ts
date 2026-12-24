import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'wake',
  summary: 'wake the cat up',
  since: '0.1.0',
  examples: [{ command: 'nap && wake', note: 'the shortest nap ever' }],
  macan: 'This had better be important.',
  seeAlso: ['nap', 'macan'],
  run({ system, print, style }) {
    const { macan } = system;
    if (!macan.body.get().asleep) {
      print('He is awake. He was only pretending not to notice you.');
      return;
    }
    const tired = macan.memory.energy < 40;
    macan.wake();
    if (tired) macan.change({ happiness: -4 });
    macan.strike(tired ? 'angry' : 'looking', 4);
    system.events.emit('attention', { kind: 'wake' });
    const line = tired
      ? ['I was in the middle of a dream. There was tuna.', 'Is the server on fire? No? Then why.']
      : ['Fine. I am up.', 'I was resting my eyes.'];
    print(`${style.muted('Macan:')} "${macan.choose(line)}"`);
  },
});
