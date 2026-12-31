import { COLORS, type Art } from '../art.ts';
import type { Frame } from '../types.ts';

export const FISH: Art = [
  '........',
  '...ww..w',
  '.wwwwwww',
  'ww.wwww.',
  'wwwwwwww',
  '.wwwww.w',
  '...w....',
];

export const YARN: Art = [
  '..GGGG..',
  '.GnnGGG.',
  'GnGGnnGG',
  'GGnnGGnG',
  'GnGGnnGG',
  'GGnnGGnG',
  '.GGGnnG.',
  '..GGGG.n',
];

export const VASE: Art = [
  '..dddd..',
  '...dd...',
  '..dood..',
  '.dooood.',
  '.dowood.',
  '.dooood.',
  '..dood..',
  '..dddd..',
];

export function stamp({ context, color }: Frame, art: Art, left: number, top: number): void {
  for (const [y, row] of art.entries()) {
    for (let x = 0; x < row.length; x++) {
      const name = COLORS[row[x]!];
      if (!name) continue;
      context.fillStyle = color(name);
      context.fillRect(left + x, top + y, 1, 1);
    }
  }
}
