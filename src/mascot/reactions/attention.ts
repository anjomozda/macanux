import { defineReactions } from '../types.ts';

export default defineReactions('attention', [
  {
    when: ({ event, recent }) => event.kind === 'call' && recent(45) >= 4,
    direct: true,
    pose: 'angry',
    say: ['Yes. Still here. Still a cat.', 'You do know there is a command that shows files?'],
  },
  {
    when: ({ event, recent }) => event.kind === 'call' && recent(45) === 3,
    direct: true,
    pose: 'looking',
    say: ['Again?'],
  },
  {
    when: ({ event, recent }) => event.kind === 'call' && recent(45) === 2,
    direct: true,
    pose: 'looking',
    say: ['You called?'],
  },
  {
    when: ({ event }) => event.kind === 'call',
    direct: true,
    pose: 'looking',
    say: ['Yes?'],
  },
  {
    when: ({ event, system }) => event.kind === 'poke' && system.macan.body.get().asleep,
    direct: true,
    say: ['Mrrp. Five more minutes.', 'I am asleep. This is me sleep-talking.'],
  },
  {
    when: ({ event, recent }) => event.kind === 'poke' && recent(12) >= 5,
    direct: true,
    pose: 'angry',
    cooldown: 6,
    say: ['I have claws. This is your only warning.', 'Stop poking the administrator.'],
  },
  {
    when: ({ event }) => event.kind === 'poke',
    direct: true,
    pose: 'happy',
    cooldown: 8,
    say: [
      'Mrrp.',
      'That tickles. Do not tell anyone.',
      'You may use the pet command like everyone.',
    ],
  },
]);
