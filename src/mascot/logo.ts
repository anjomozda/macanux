import type { Pixels } from './sprites.ts';

/** The name of the system. The U has ears, and it is looking at you. */
export const WORDMARK: Pixels = [
  'o...o..oo...ooo..oo..o..o.o...o.o...o',
  'oo.oo.o..o.o....o..o.oo.o.oo.oo..o.o.',
  'o.o.o.o..o.o....o..o.o.oo.o...o...o..',
  'o...o.oooo.o....oooo.o..o.oG.Go...o..',
  'o...o.o..o.o....o..o.o..o.o...o..o.o.',
  'o...o.o..o..ooo.o..o.o..o..ooo..o...o',
];

export const WORDMARK_WIDTH = WORDMARK[0]!.length;
