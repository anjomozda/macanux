import { clockOf } from '../core/dates.ts';

// Spoiler ahead. This belongs to the third life.

/** One for every ten seconds of a minute. Nobody has ever stayed for all of them. */
const STROKES = ['pip', 'pip pip pip', 'peep', 'pip pip pip pip', 'pip', 'pip peep pip'];
const EVERY = 10_000;

const two = (value: number): string => String(value).padStart(2, '0');

/** What somebody hears who calls now: the time of the next stroke, and then the stroke. */
export function speakingClock(now: number): string {
  const { hour, minute, second } = clockOf((Math.floor(now / EVERY) + 1) * EVERY);
  const time = `${two(hour)}:${two(minute)}`;
  const words = second === 0 ? `${time} exactly` : `${time} and ${second} seconds`;
  const strokes = STROKES[(second / 10 + STROKES.length - 1) % STROKES.length]!;
  return `At the last stroke it will be ${words}.\n${strokes}\n`;
}
