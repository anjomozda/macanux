import { defineReactions } from '../types.ts';

export default defineReactions('sudo', [
  {
    when: ({ event }) => event.granted,
    direct: true,
    pose: 'confused',
    say: ['Fine. Once. Do not touch my processes.'],
  },
  {
    when: ({ recent }) => recent(300) >= 5,
    direct: true,
    pose: 'angry',
    say: [
      'You are persistent. That is a cat quality. Still no.',
      'Asking more often does not make you root. Or does it?',
    ],
  },
  {
    direct: true,
    pose: 'angry',
    say: ['Permission denied. I am the administrator.'],
  },
]);
