import { plural } from '../../core/text.ts';
import { toBlocks, trim } from '../../mascot/blocks.ts';
import { friendshipLevel } from '../../mascot/needs.ts';
import { ANIMATIONS } from '../../mascot/sprites.ts';
import { LIVES } from '../../story/index.ts';
import { table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';
import { bar, beside } from './_card.ts';

export default defineCommand({
  name: 'macan',
  summary: 'see how the cat is doing',
  since: '0.1.0',
  description:
    'Shows his mood and his needs. They change with time, but he can look after himself: nothing bad happens when you are away.',
  examples: [{ command: 'macan', note: 'how he feels' }],
  macan: 'I am fine. I am always fine.',
  seeAlso: ['pet', 'feed', 'play', 'nap', 'lives'],
  run({ system, print, style, columns }) {
    const { macan, lives, stats } = system;
    const { asleep } = macan.body.get();
    const { energy, hunger, happiness, friendship } = macan.memory;
    const { title, next } = friendshipLevel(friendship);
    const pixels = trim(ANIMATIONS[asleep ? 'sleeping' : 'sitting'].frames[0]!);

    const rows = [
      ['Mood', macan.mood],
      ['Energy', bar(energy, style)],
      ['Hunger', bar(hunger, style)],
      ['Happiness', bar(happiness, style)],
      ['You are', title.toLowerCase()],
      ['Friendship', next === undefined ? String(friendship) : `${friendship} of ${next}`],
      ['Petted', plural(stats.get('macan.pet'), 'time')],
      ['Lives', `${lives.found.length} of ${LIVES} remembered`],
    ].map(([label, value]) => [style.muted(label!), value!]);

    print();
    for (const line of beside(toBlocks(pixels, style), pixels[0]!.length, table(rows), columns)) {
      print(line);
    }
    print();
  },
});
