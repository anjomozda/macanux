import { defineReactions } from '../types.ts';

export default defineReactions('unknown', [
  {
    when: ({ recent }) => recent(90) >= 5,
    pose: 'hiding',
    cooldown: 30,
    say: [
      'I am going to sit behind the terminal until you are done.',
      'At this point you are just making sounds.',
    ],
  },
  {
    when: ({ recent }) => recent(60) >= 3,
    pose: 'angry',
    cooldown: 20,
    say: [
      'Have you considered reading the manual, human?',
      'There is a command called help. It is not an insult. Yet.',
    ],
  },
  {
    pose: 'confused',
    cooldown: 6,
    say: [
      "That command doesn't exist. I checked. Twice.",
      'I looked under everything. No such command.',
      'Interesting word. Means nothing here.',
      'That was either a typo or a spell. Neither worked.',
    ],
  },
]);
