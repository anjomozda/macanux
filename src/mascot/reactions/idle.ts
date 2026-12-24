import { defineReactions } from '../types.ts';

export default defineReactions('idle', [
  {
    cooldown: 600,
    say: [
      'Wake me up when you figure it out.',
      'Take your time. I have nine lives.',
      'The cursor and I are both waiting.',
    ],
  },
]);
