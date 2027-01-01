import { formatDate } from '../../core/dates.ts';
import { plural, wrap } from '../../core/text.ts';
import { friendshipLevel } from '../../mascot/needs.ts';
import { defineCommand } from '../types.ts';

const DAY = 86_400_000;

/** What he thinks of you, and what it takes to get further. One entry for every level. */
const LEVELS: readonly { thinks: string; hint?: string }[] = [
  {
    thinks: 'I do not know you. Your shoes have told me some things.',
    hint: 'Come back. He notices that.',
  },
  {
    thinks: 'You may stay. Over there.',
    hint: 'It has something to do with the kitchen.',
  },
  {
    thinks: 'You open things that I cannot. That is your whole appeal.',
    hint: 'It is warm, and you have to sit still for it.',
  },
  {
    thinks: 'You are a good temperature.',
    hint: 'A job. Unpaid, with hair on everything.',
  },
  {
    thinks: 'You do as you are told, mostly. I have no complaints on paper.',
    hint: 'Start sleeping in the middle of the day.',
  },
  {
    thinks: 'You stare at windows now. I am not saying I taught you.',
    hint: 'The last one is not earned in a day. Or in a hundred.',
  },
  {
    thinks: 'You are mine. I do not repeat this.',
  },
];

export default defineCommand({
  name: 'friendship',
  summary: 'find out where you stand with him',
  since: '0.2.0',
  description:
    'Shows your level, what Macan thinks of you, what you have done together and since when. He only counts up. The next level is a secret, but there is a hint.',
  examples: [{ command: 'friendship', note: 'be brave' }],
  macan: 'You are asking. That costs you a point. I am joking. I do not joke.',
  seeAlso: ['macan', 'pet', 'feed', 'play'],
  run({ system, print, style, columns }) {
    const { memory } = system.macan;
    const { level, title } = friendshipLevel(memory.friendship);
    const { thinks, hint } = LEVELS[level - 1]!;
    const { stats } = system;
    const days = Math.max(0, Math.floor((system.now() - memory.metAt) / DAY));
    const say = (text: string, colour = (line: string) => line) => {
      for (const line of wrap(text, columns)) print(colour(line));
    };

    say(`Level ${level} of ${LEVELS.length}: ${title}`, style.bright);
    say(`"${thinks}"`);
    print();
    say(
      `Petted ${plural(stats.get('macan.pet'), 'time')}, fed ${plural(stats.get('macan.feed'), 'time')}, played ${plural(stats.get('macan.play'), 'time')}.`,
    );
    const met = formatDate(memory.metAt, '%e %B %Y').trim();
    say(`Since ${met}, ${days === 0 ? 'today' : `${plural(days, 'day')} ago`}.`);
    print();
    if (hint === undefined) {
      say('There is nothing above this.', style.muted);
      return;
    }
    say('Next: ???', style.muted);
    say(`Hint: ${hint}`, style.muted);
  },
});
