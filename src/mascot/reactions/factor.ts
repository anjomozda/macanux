import { defineReactions, type Reaction } from '../types.ts';

const about = (number: string, say: string): Reaction<'exec'> => ({
  when: ({ event }) => event.name === 'factor' && event.args.includes(number),
  say: [say],
});

export default defineReactions('exec', [
  about('99', 'Three, three, eleven. Ninety-nine lives would be a lot of work.'),
  about('9', 'Three times three. I keep my lives in a square.'),
]);
