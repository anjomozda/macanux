import { humanDuration } from './text.ts';

const UNITS = [
  [/^d(ays?)?$/, 86_400],
  [/^h((ou)?rs?)?$/, 3600],
  [/^m(in(ute)?s?)?$/, 60],
  [/^s(ec(ond)?s?)?$/, 1],
] as const;

/**
 * Seconds in `90`, `90s`, `1h30m`, `10 minutes` or `1:30:00`. A number without a unit counts
 * seconds, and 1:30 is a minute and a half.
 */
export function parseDuration(text: string): number | undefined {
  const words = text.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(words)) return Number(words);

  if (/^\d+(:[0-5]?\d){1,2}$/.test(words)) {
    return words.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  }

  if (!/^(\d+(\.\d+)?\s*[a-z]+\s*)+$/.test(words)) return undefined;
  let seconds = 0;
  let last = -1;
  for (const [, amount, name] of words.matchAll(/(\d+(?:\.\d+)?)\s*([a-z]+)/g)) {
    const unit = UNITS.findIndex(([pattern]) => pattern.test(name!));
    // Large units come first, and each of them once.
    if (unit <= last) return undefined;
    last = unit;
    seconds += Number(amount) * UNITS[unit]![1];
  }
  return seconds;
}

/** 5400 -> "1h 30m". */
export const formatDuration = (seconds: number): string =>
  humanDuration(seconds).replace(/(?<=\w) 0s$/, '');
