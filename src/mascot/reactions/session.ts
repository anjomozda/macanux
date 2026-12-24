import { defineReactions } from '../types.ts';

export default defineReactions('clear', [
  {
    when: ({ recent }) => recent(60) >= 4,
    pose: 'angry',
    cooldown: 60,
    say: ['There is nothing left to clear. Except your conscience.'],
  },
  {
    pose: 'angry',
    cooldown: 90,
    say: ['I just organized that.', 'I was reading that.', 'And where am I supposed to sit now?'],
  },
]);
