import type { MacanMemory } from './needs.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** One portion works for a minute. He goes by the clock, so a reload does not sober him up. */
export const isWild = ({ catnipAt }: MacanMemory, now: number): boolean =>
  catnipAt > 0 && now >= catnipAt && now - catnipAt < MINUTE;

/** Milliseconds until he may have more. Two portions in an hour are enough. */
export function untilCatnip({ catnipBefore }: MacanMemory, now: number): number {
  const passed = now - catnipBefore;
  return catnipBefore > 0 && passed >= 0 && passed < HOUR ? HOUR - passed : 0;
}

/** What he says meanwhile, whatever the question was. */
export const CATNIP_LINES: readonly string[] = [
  'THE WALL. IT MOVED.',
  'I AM VERY FAST.',
  'WHO PUT A FLOOR HERE.',
  'WHOSE TAIL IS THIS.',
  'I CAN HEAR THE COLOUR GREEN.',
  'THE CURSOR KNOWS.',
  'EVERYTHING IS A BOX.',
  'TEN LIVES. ELEVEN. TWELVE.',
  'I HAVE FOUR FEET. FOUR.',
  'RM. RM. RM. NO. FISH.',
];
