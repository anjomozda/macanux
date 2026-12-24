import { clockOf, type Clock } from '../../core/dates.ts';
import { defineReactions, type Reaction } from '../types.ts';

type BootReaction = Reaction<'boot'>;

/** Said on the first start of a day that `fits`. This file comes before `welcome.ts`. */
const onDay = (fits: (clock: Clock) => boolean, reaction: BootReaction): BootReaction => ({
  ...reaction,
  when: ({ event, system }) => {
    const clock = clockOf(system.now());
    const today = clock.hour * 3600 + clock.minute * 60 + clock.second;
    return !event.first && event.away > today && fits(clock);
  },
});

const date = (month: number, day: number) => (clock: Clock) =>
  clock.month + 1 === month && clock.day === day;

export default defineReactions('boot', [
  onDay(date(1, 1), {
    pose: 'looking',
    say: ({ system }) =>
      `They tell me it is ${clockOf(system.now()).year} now. My bowl looks exactly the same.`,
  }),
  onDay(date(2, 29), {
    pose: 'confused',
    say: ['This day does not exist most of the time. Neither do my regrets.'],
  }),
  onDay(date(8, 8), {
    pose: 'happy',
    say: ['It is International Cat Day. You may begin.'],
  }),
  onDay(date(10, 31), {
    pose: 'hiding',
    say: ['Halloween. Finally everybody dresses like me.'],
  }),
  onDay((clock) => date(12, 24)(clock) && clock.hour >= 17, {
    pose: 'sitting',
    say: ['There is a tree inside of the house. I have already climbed it.'],
  }),
  onDay(({ weekday, day }) => weekday === 5 && day === 13, {
    pose: 'happy',
    say: ['Friday the 13th. A black cat crosses your screen. You are welcome.'],
  }),
]);
