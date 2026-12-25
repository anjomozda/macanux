import { defineReactions } from '../types.ts';

export default defineReactions('game', [
  {
    when: ({ event }) => event.record && event.score >= 50,
    direct: true,
    pose: 'happy',
    say: [
      'I have seen better. Not here, and not by you, but I have seen better.',
      'I was not watching. It was beautiful.',
    ],
  },
  {
    when: ({ event }) => event.record && event.score > 0,
    direct: true,
    pose: 'happy',
    say: [
      'A record. I will deny that I am impressed.',
      'Write that down. I already did.',
      'So you can do things. Good to know.',
    ],
  },
  {
    when: ({ recent }) => recent(600) >= 5,
    pose: 'looking',
    cooldown: 900,
    say: [
      'Again? My bowl has fewer rounds than that.',
      'Five games in ten minutes. I count more than fish, you know.',
    ],
  },
  {
    when: ({ event }) => event.score === 0,
    pose: 'confused',
    cooldown: 120,
    say: ['Zero. Perfectly round. Like me.', 'That was quick. Was that the tutorial?'],
  },
  {
    chance: 0.35,
    cooldown: 180,
    pose: 'sitting',
    say: ['Not bad. Not a record either.', 'You nearly had it. I nearly cared.'],
  },
]);
