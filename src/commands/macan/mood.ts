import type { MacanMemory, Mood } from '../../mascot/needs.ts';
import { defineCommand } from '../types.ts';

interface Explanation {
  /** What he feels, and why. He would never say this himself. */
  why: (memory: MacanMemory) => string;
  /** A command that helps, or at least does no harm. */
  hint: (memory: MacanMemory) => string;
}

export const EXPLANATIONS: Readonly<Record<Mood, Explanation>> = {
  napping: {
    why: ({ energy }) =>
      energy >= 80
        ? 'Macan is asleep. He is not tired at all, he just likes it.'
        : 'Macan is asleep. He needs it, so walk quietly.',
    hint: ({ energy }) => (energy >= 80 ? 'wake' : 'macan'),
  },
  wild: {
    why: () => 'Macan is not himself. There was catnip, and it is over when it is over.',
    hint: () => 'sleep 60',
  },
  hungry: {
    why: ({ hunger }) =>
      hunger >= 85
        ? 'Macan is very hungry. He looks at the bowl, then at you, then at the bowl.'
        : 'Macan is hungry. The last meal was hours ago, or it feels like that.',
    hint: () => 'feed',
  },
  sleepy: {
    why: ({ happiness }) =>
      happiness >= 60
        ? 'Macan is sleepy. It was a good day, and good days are exhausting.'
        : 'Macan is sleepy. He has been awake for too long, and that is your fault.',
    hint: () => 'nap',
  },
  annoyed: {
    why: () => 'Macan is annoyed. That was one pat too many, and he has counted them.',
    hint: () => 'sleep 20',
  },
  purring: {
    why: ({ friendship }) =>
      friendship >= 100
        ? 'Macan is happy. He is with you, and that is the reason. Do not tell him.'
        : 'Macan is happy. Somebody has been nice to him lately. It may have been you.',
    hint: () => 'purr',
  },
  content: {
    why: ({ energy, hunger }) =>
      hunger >= 40
        ? 'Macan is content. He could eat something, but he is not in a hurry.'
        : energy >= 60
          ? 'Macan is content. He is not hungry and not tired, and he is waiting for something to move.'
          : 'Macan is content. Nothing is missing, and nothing has to happen.',
    hint: ({ energy, hunger }) => (hunger >= 40 ? 'feed' : energy >= 60 ? 'play' : 'pet'),
  },
  bored: {
    why: ({ energy }) =>
      energy >= 50
        ? 'Macan is bored. He has a lot of energy, and he is looking at the things on your table.'
        : 'Macan is bored. Nobody has paid attention to him for a while.',
    hint: ({ energy }) => (energy >= 50 ? 'play' : 'pet'),
  },
};

export default defineCommand({
  name: 'mood',
  summary: 'find out why he looks at you like that',
  since: '0.2.0',
  description:
    'Explains how Macan feels, what the reason is and what would help. With --short it prints one word, which is useful in scripts.',
  flags: { short: { short: 's', summary: 'only one word' } },
  examples: [
    { command: 'mood', note: 'what is it now?' },
    { command: 'mood --short', note: 'for a script' },
  ],
  macan: 'It is not a mood. It is an opinion.',
  seeAlso: ['macan', 'pet', 'feed', 'play'],
  run({ flags, system, print, style }) {
    const { mood, memory } = system.macan;
    if (flags.short) {
      print(mood);
      return;
    }
    const { why, hint } = EXPLANATIONS[mood];
    print(why(memory));
    print(`${style.muted('Try:')} ${style.command(hint(memory), style.bright(hint(memory)))}`);
  },
});
