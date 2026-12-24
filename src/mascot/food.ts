import type { Effect } from './needs.ts';

export interface Food {
  name: string;
  /** With its article: "a fish". */
  served: string;
  effect: Effect;
  /** Where it goes when he does not want it. */
  refused?: boolean;
  says: readonly string[];
}

export const FOODS: readonly Food[] = [
  {
    name: 'fish',
    served: 'a fish',
    effect: { happiness: 10, friendship: 5, hunger: -40, energy: 5 },
    says: ['Acceptable. You may continue.', 'It looked at me. I looked back. I won.'],
  },
  {
    name: 'tuna',
    served: 'a can of tuna',
    effect: { happiness: 12, friendship: 5, hunger: -50, energy: 5 },
    says: ['I heard that can from two directories away.', 'You are learning.'],
  },
  {
    name: 'chicken',
    served: 'some chicken',
    effect: { happiness: 8, friendship: 4, hunger: -45, energy: 5 },
    says: ['Tastes like uptime.', 'Leave the rest. I will watch it.'],
  },
  {
    name: 'kibble',
    served: 'a bowl of kibble',
    effect: { happiness: 2, friendship: 1, hunger: -30, energy: 3 },
    says: ['Dry. Like your commit messages.', 'I eat this under protest.'],
  },
  {
    name: 'milk',
    served: 'a saucer of milk',
    effect: { happiness: 3, friendship: 1, hunger: -10 },
    says: ['Most cats cannot digest this. I am not most cats.', 'A cliche. But a warm one.'],
  },
  {
    name: 'bug',
    served: 'a bug',
    effect: { happiness: 9, friendship: 3, hunger: -5, energy: -5 },
    says: ['Crunchy. Where did you find it? Line 42?', 'One less in production.'],
  },
  {
    name: 'salad',
    served: 'a salad',
    refused: true,
    effect: { happiness: -4 },
    says: ['No.', 'I am going to pretend that this did not happen.'],
  },
];
