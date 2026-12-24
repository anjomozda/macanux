import { humanDuration } from '../../core/text.ts';
import { defineReactions } from '../types.ts';

const DAY = 86_400;

export default defineReactions('boot', [
  { when: ({ event }) => event.first, pose: 'looking', say: ['Oh. A human. It has been a while.'] },
  {
    when: ({ event }) => event.away > 30 * DAY,
    pose: 'happy',
    say: ({ event }) =>
      `You were gone for ${Math.floor(event.away / DAY)} days. I kept the system warm.`,
  },
  {
    when: ({ event }) => event.away > 2 * DAY,
    pose: 'happy',
    say: ({ event }) => `${humanDuration(event.away)}. Not that anyone was counting.`,
  },
  {
    when: ({ event }) => event.away > 6 * 3600,
    pose: 'looking',
    say: ['You again. Good.', 'I did not touch your files. I sat on them.'],
  },
]);
