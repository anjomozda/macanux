import { clockOf } from '../../core/dates.ts';
import type { System } from '../../core/system.ts';
import { defineReactions, type Reaction } from '../types.ts';

/** Remarks in one night. After that he has made his point. */
const MOST = 2;
/** Seconds between the first and the second. */
const PAUSE = 30 * 60;

/** The night is between one and five. */
const isNight = (system: System): boolean => {
  const { hour } = clockOf(system.now());
  return hour >= 1 && hour < 5;
};

/** One counter for every night, so that a reload does not make him forget. */
const counter = (system: System): string => {
  const { year, month, day } = clockOf(system.now());
  return `macan.late.${year}-${month + 1}-${day}`;
};

const remark = (fits: (system: System) => boolean, say: readonly string[]): Reaction<'exec'> => ({
  when: ({ event, system }) =>
    isNight(system) &&
    fits(system) &&
    !system.macan.body.get().asleep &&
    system.commands.get(event.name)?.category !== 'macan' &&
    system.stats.get(counter(system)) < MOST,
  pose: 'looking',
  cooldown: PAUSE,
  say: ({ system }) => {
    system.stats.bump(counter(system));
    return system.macan.choose(say);
  },
});

/** June to August. He has not heard of the other half of the world. */
const isSummer = (system: System): boolean => {
  const { month } = clockOf(system.now());
  return month >= 5 && month <= 7;
};

const BIRDS = [
  'The birds will start soon. I have plans for them.',
  'Almost time for the birds. Somebody has to judge them.',
];

const LATE = [
  'Still here. I thought the night shift was mine.',
  'It is very late. I only mention it because I am counting.',
  'Both of us are awake. Only one of us is built for it.',
];

/** Everything he can say about it. */
export const REMARKS: readonly string[] = [...BIRDS, ...LATE];

export default defineReactions('exec', [
  remark(isSummer, BIRDS),
  remark((system) => !isSummer(system), LATE),
]);
