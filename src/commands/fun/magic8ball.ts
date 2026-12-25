import { formatDate } from '../../core/dates.ts';
import { pick, seededRng, seedOf } from '../../core/random.ts';
import { wrap } from '../../core/text.ts';
import { toBlocks } from '../../mascot/blocks.ts';
import type { Pixels } from '../../mascot/sprites.ts';
import { beside } from '../macan/_card.ts';
import { defineCommand } from '../types.ts';

export const ANSWERS: readonly string[] = [
  'Exit status 0. That means yes.',
  'Yes. The logs agree.',
  'All processes say yes.',
  'Yes, and sooner than you have a backup.',
  'It compiles in my head. So, yes.',
  'Nine lives out of nine say yes.',
  'Yes. The cat has already signed it.',
  'Certainly. I would do it in production.',
  'Exit status 1. That means no.',
  'Permission denied.',
  'No such future.',
  'Not on this kernel.',
  'The cat sat on that option. It is flat now.',
  'Not in this life. Ask again in the next one.',
  'Segmentation fault. Take it as a no.',
  'Ask again after a reboot.',
  'The answer is in a directory you cannot read.',
  'Still loading. Do something else in the meantime.',
  'It depends on the load average.',
  'The cat knows. The cat is not telling.',
  'Unclear. Feed somebody and ask again.',
  'Both. It is a race condition.',
  'I have an answer. You have the wrong question.',
];

const BALL: Pixels = [
  '....oooooo....',
  '..ooXXXXXXoo..',
  '.oXXXwwwwXXXo.',
  '.oXXwwXXwwXXo.',
  'oXXXwwXXwwXXXo',
  'oXXXXwwwwXXXXo',
  'oXXXwwXXwwXXXo',
  'oXXXwwXXwwXXXo',
  'oXXXXwwwwXXXXo',
  '.oXXXXXXXXXXo.',
  '.oXXXXXXXXXXo.',
  '..ooXXXXXXoo..',
  '....oooooo....',
];

/** The same question gets the same answer until midnight. It is an oracle, not a coin. */
export function answerTo(question: string, day: string): string | undefined {
  const plain = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return plain === '' ? undefined : pick(seededRng(seedOf(`${day} ${plain}`)), ANSWERS);
}

export default defineCommand({
  name: 'magic8ball',
  summary: 'ask any question, get some answer',
  since: '0.2.0',
  aliases: ['8ball'],
  description:
    'Answers questions that can be answered with yes, no, or something else entirely. The same question gets the same answer all day long. Asking again does not help.',
  args: [{ name: 'question', optional: true, many: true }],
  examples: [
    { command: 'magic8ball should I deploy on a Friday?', note: 'it knows' },
    { command: '8ball "will the cat forgive me?"', note: 'it knows, and hesitates' },
  ],
  macan: 'It is round and it rolls. That is all the wisdom I need from it.',
  seeAlso: ['fortune'],
  run({ args, system, stdout, print, style, columns }) {
    const answer = answerTo(args.join(' '), formatDate(system.now(), '%F'));
    if (answer === undefined) {
      print('The ball is waiting for a question.');
      return 1;
    }
    if (!stdout.isTTY) {
      print(answer);
      return 0;
    }
    const width = BALL[0]!.length;
    const lines = wrap(answer, 34).map((line) => style.bright(line));
    for (const line of beside(toBlocks(BALL, style), width, lines, columns)) print(line);
    return 0;
  },
});
