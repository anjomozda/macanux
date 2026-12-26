/** Pixels, one letter each. */
export type Art = readonly string[];

/** `o` outline, `X` fur, `G` eye, `n` nose, `w` light, `d` shadow. */
export const COLORS: Record<string, string | undefined> = {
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
