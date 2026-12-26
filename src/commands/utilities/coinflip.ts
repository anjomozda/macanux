import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

/** Somebody has worked out that a real coin lands on its edge about this often. */
const EDGE = 1 / 6000;
const MAX = 1_000_000;

export default defineCommand({
  name: 'coinflip',
  summary: 'let a coin decide',
  since: '0.2.0',
  aliases: ['flip'],
  description:
    'Flips a coin, or as many as you like, and counts. The coin is fair. What happens to it in the air is out of our hands.',
  args: [{ name: 'times', optional: true, summary: 'how often, once if you do not say' }],
  examples: [
    { command: 'coinflip', note: 'heads or tails' },
    { command: 'coinflip 100', note: 'to be sure' },
  ],
  macan: 'It is small, it is shiny, and you throw it. I am trying to stay calm.',
  run({ args, system, print, style }) {
    const times = Number(args[0] ?? 1);
    if (!Number.isInteger(times) || times < 1) {
      throw new UsageError(`"${args[0]!}" is not a number of coins`);
    }
    if (times > MAX) throw new UsageError('there are not that many coins in here');

    const counts = { heads: 0, tails: 0, edge: 0 };
    for (let i = 0; i < times; i++) {
      const luck = system.rng();
      counts[luck < EDGE ? 'edge' : luck < 0.5 + EDGE / 2 ? 'heads' : 'tails']++;
    }
    if (counts.edge > 0) {
      system.macan.strike('playing', 8);
      system.macan.say('It is standing. Nobody move. It is mine now.', 'playing');
    }
    if (times === 1) {
      print(style.bright(counts.edge ? 'edge' : counts.heads ? 'heads' : 'tails'));
      return;
    }
    const edge = counts.edge > 0 ? `, edge ${counts.edge}` : '';
    print(`heads ${counts.heads}, tails ${counts.tails}${edge}`);
  },
});
