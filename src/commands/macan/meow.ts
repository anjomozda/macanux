import { pick } from '../../core/random.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'meow',
  summary: 'say something in his language',
  since: '0.1.0',
  args: [{ name: 'message', optional: true, many: true, summary: 'he translates it' }],
  examples: [
    { command: 'meow', note: 'start a conversation' },
    { command: 'meow where is my coffee', note: 'have something translated' },
  ],
  macan: 'Your accent is terrible.',
  seeAlso: ['macan', 'cat'],
  run({ args, system, print, style }) {
    if (args.length > 0) {
      const sounds = ['meow', 'mrow', 'mrrp', 'mew', 'prrt', 'miau'];
      print(args.map(() => pick(system.rng, sounds)).join(' '));
      return;
    }
    system.macan.strike('looking', 4);
    const line = system.macan.choose([
      'Meow. Whatever that is supposed to mean.',
      'You just insulted my mother. She is also a cat.',
      'Close. But the ending is wrong.',
      'Meow yourself.',
      'I speak nine languages. This was none of them.',
    ]);
    print(`${style.muted('Macan:')} "${line}"`);
  },
});
