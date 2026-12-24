import type { Frame } from '../types.ts';

type Art = readonly string[];

/** `o` outline, `X` fur, `G` eye, `n` nose, `w` light, `d` shadow. */
const COLORS: Record<string, string | undefined> = {
  o: 'muted',
  X: 'surface',
  G: 'bright',
  n: 'green',
  w: 'text',
  d: 'dark',
};

export const HEAD: Art = [
  'o........o',
  'oo......oo',
  'oXoooooXXo',
  'oXXXXXXXXo',
  'oXGGXXGGXo',
  'oXGGXXGGXo',
  'oXXXXXXXXo',
  'oXXXnnXXXo',
  '.oXXXXXXo.',
  '..oooooo..',
];

export const HEAD_BLINK: Art = HEAD.map((row, y) =>
  y === 4 ? row.replaceAll('G', 'X') : y === 5 ? row.replaceAll('G', 'n') : row,
);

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
