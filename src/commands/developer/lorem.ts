import { pick, randomInt, seededRng, type Rng } from '../../core/random.ts';
import { wrap } from '../../core/text.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const MAX = 1000;

/** What a cat thinks. Words in brackets are replaced by something from the list of that name. */
const SENTENCES = [
  '{time} I {deed}.',
  'I {deed}, and then I {deed}.',
  'The {thing} is mine now.',
  'Somebody has moved the {thing}, and nobody asked me.',
  'There is a bird behind the {thing}.',
  'Nobody needs a {thing} more than I do.',
  'A nap {place} is worth two {place}.',
  'First a nap, then the {thing}, then another nap.',
  'They told me to stop, so I {deed}.',
  'The human sleeps {place}, which is wrong.',
  'It is warm {place}, and {time} it is also quiet.',
  'I looked at the {thing} until it looked away.',
  'Dinner was late again, so I {deed}.',
  'Every {thing} is a bed for somebody who believes in it.',
  '{time} the {thing} makes a sound that only I can hear.',
  'I have never seen this {thing} before in my life.',
];

const WORDS: Readonly<Record<string, readonly string[]>> = {
  thing: [
    'box',
    'window',
    'door',
    'curtain',
    'keyboard',
    'blanket',
    'spoon',
    'bowl',
    'red dot',
    'vacuum cleaner',
    'paper bag',
    'houseplant',
  ],
  place: [
    'on the keyboard',
    'under the sofa',
    'in the sink',
    'behind the curtain',
    'on top of the fridge',
    'next to the heater',
    'in the smallest box',
    'on the clean laundry',
  ],
  time: [
    'at three in the morning',
    'right after breakfast',
    'during the important call',
    'in the middle of the night',
    'a little before dinner',
    'between two naps',
    'on Tuesdays',
    'when nobody is looking',
  ],
  deed: [
    'stare at the {thing}',
    'push the {thing} off the table',
    'guard the {thing}',
    'sit {place}',
    'sleep {place}',
    'count the birds',
    'sing',
    'run from one end of the flat to the other',
    'wait {place}',
  ],
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** One sentence after another, and never the same kind twice in a row. */
export function* think(rng: Rng): Generator<string, never> {
  const fill = (text: string): string =>
    text.replace(/\{(\w+)\}/g, (_, list: string) => fill(pick(rng, WORDS[list]!)));
  let last = '';
  for (;;) {
    const kind = pick(
      rng,
      SENTENCES.filter((sentence) => sentence !== last),
    );
    last = kind;
    yield capitalize(fill(kind));
  }
}

export default defineCommand({
  name: 'lorem',
  summary: 'fill a page with the thoughts of a cat',
  since: '0.2.0',
  description:
    'Placeholder text for layouts that are not finished yet. It prints one paragraph or as many as you like, or an exact number of sentences or words. The same --seed always gives the same text.',
  args: [{ name: 'paragraphs', optional: true, summary: `up to ${MAX}` }],
  flags: {
    words: { short: 'w', type: 'number', value: 'count', summary: 'exactly this many words' },
    sentences: { short: 's', type: 'number', value: 'count', summary: 'this many sentences' },
    seed: { type: 'number', value: 'number', summary: 'choose which text it is' },
  },
  examples: [
    { command: 'lorem', note: 'one paragraph' },
    { command: 'lorem 3 --seed 9', note: 'three, and always the same three' },
    { command: 'lorem --words 12', note: 'for a headline that is too long' },
  ],
  macan: 'I did not agree to this publication.',
  async run({ args, flags, system, stdout, print, columns }) {
    const numbers = [args[0], flags.words, flags.sentences].filter((value) => value !== undefined);
    if (numbers.length > 1) {
      throw new UsageError('it is either paragraphs, or --words, or --sentences');
    }
    const count = Number(numbers[0] ?? 1);
    if (!Number.isInteger(count) || count < 1 || count > MAX) {
      throw new UsageError(`it needs a number from 1 to ${MAX}`);
    }
    const rng = flags.seed === undefined ? system.rng : seededRng(flags.seed);
    const thoughts = think(rng);
    const sentences = (wanted: number) =>
      Array.from({ length: wanted }, () => thoughts.next().value).join(' ');
    const show = (paragraph: string) => {
      if (!stdout.isTTY) print(paragraph);
      else for (const line of wrap(paragraph, Math.min(columns, 80))) print(line);
    };

    if (flags.words !== undefined) {
      const words: string[] = [];
      while (words.length < count) words.push(...thoughts.next().value.split(' '));
      show(`${words.slice(0, count).join(' ').replace(/[.,]$/, '')}.`);
      return;
    }
    if (flags.sentences !== undefined) {
      show(sentences(count));
      return;
    }
    for (let i = 0; i < count; i++) {
      if (i > 0) print();
      show(sentences(randomInt(rng, 4, 7)));
      await stdout.drain();
    }
  },
});
