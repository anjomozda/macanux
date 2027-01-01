import type { Mood } from '../../mascot/needs.ts';
import { defineCommand } from '../types.ts';

/** Purring is not a service. In these moods he has something else on his mind. */
const REFUSALS: Partial<Record<Mood, string>> = {
  annoyed: 'No. You know what you did.',
  wild: 'NO TIME. THE WALL.',
  hungry: 'An engine does not run on nothing. Try: feed fish',
  bored: 'It takes a reason. Try: pet',
};

const BREATHS = 8;
/** One breath in and out again, as lengths of the line. */
const BREATH = [2, 4, 7, 11, 16, 20, 23, 24, 23, 20, 16, 11, 7, 4];

export default defineCommand({
  name: 'purr',
  summary: 'put the cat to use as background noise',
  since: '0.2.0',
  description:
    'Macan purrs for a while, in and out like breathing, until he has had enough or you press Ctrl+C. He has to be in the mood for it.',
  examples: [
    { command: 'purr', note: 'good against almost everything' },
    { command: 'pet && purr', note: 'if you want to be sure' },
  ],
  macan: 'Studies say that it heals bones. I charge by the minute.',
  seeAlso: ['pet', 'macan'],
  async run({ system, tty, print, style, sleep }) {
    const { macan } = system;
    const refusal = REFUSALS[macan.mood];
    if (refusal) {
      print(`${style.muted('Macan:')} "${refusal}"`);
      return 1;
    }
    if (!tty || system.reducedMotion) {
      print(tty ? `p${'r'.repeat(BREATH[7]!)}` : 'prrr');
      return 0;
    }
    const asleep = macan.body.get().asleep;
    const line = tty.live();
    try {
      for (let breath = 0; breath < BREATHS; breath++) {
        if (!asleep) macan.strike('happy', 3);
        for (const length of BREATH) {
          const sound = `p${'r'.repeat(length)}`;
          line.update(length > 18 ? style.bright(sound) : style.green(sound));
          await sleep(140);
        }
      }
      line.update(style.muted(asleep ? 'He turns over and goes on without a sound.' : 'Enough.'));
    } finally {
      line.done();
    }
    return 0;
  },
});
