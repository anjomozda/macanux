import type { Pixels } from './sprites.ts';

/**
 * Large letters in the style of the logo, five pixels high. Every letter stands below its own
 * name and is as wide as the way to the next name, minus the gap.
 */
const SHEET = String.raw`
A    B    C    D    E    F    G    H    I   J    K    L    M     N
 oo  ooo   ooo ooo  oooo oooo  ooo o  o ooo   oo o  o o    o   o o  o
o  o o  o o    o  o o    o    o    o  o  o     o o o  o    oo oo oo o
oooo ooo  o    o  o ooo  ooo  o oo oooo  o     o oo   o    o o o o oo
o  o o  o o    o  o o    o    o  o o  o  o  o  o o o  o    o   o o  o
o  o ooo   ooo ooo  oooo o     ooo o  o ooo  oo  o  o oooo o   o o  o

O    P    Q    R    S    T     U    V     W     X     Y     Z
 oo  ooo   oo  ooo   ooo ooooo o  o o   o o   o o   o o   o oooo
o  o o  o o  o o  o o      o   o  o o   o o   o  o o   o o     o
o  o ooo  o  o ooo   oo    o   o  o o   o o o o   o     o    oo
o  o o    o oo o o     o   o   o  o  o o  oo oo  o o    o   o
 oo  o     ooo o  o ooo    o    oo    o   o   o o   o   o   oooo

0     1   2    3    4    5    6    7    8    9
 ooo   o  ooo  ooo  o  o oooo  oo  oooo  oo   oo
o  oo oo     o    o o  o o    o       o o  o o  o
o o o  o   oo   oo  oooo ooo  ooo    o   oo   ooo
oo  o  o  o       o    o    o o  o  o   o  o    o
 ooo  ooo oooo ooo     o ooo   oo   o    oo   oo

. ,  ! ?    : ;  -   _    ' "   (  )  [  ]  /   \   |
     o ooo                o o o  o o  oo oo   o o   o
     o    o o  o          o o o o   o o   o   o o   o
     o  oo       ooo            o   o o   o  o   o  o
   o        o  o                o   o o   o o     o o
o o  o  o     o      oooo        o o  oo oo o     o o

+   =   *   <   >   #     %     &     @     $
              o o    o o  o   o  oo    ooo   ooo
 o  ooo o o  o   o  ooooo    o  o     o o o o o
ooo      o  o     o  o o    o    oo o o ooo  oo
 o  ooo o o  o   o  ooooo  o    o  o  o      o o
              o o    o o  o   o  oo o  oooo ooo
`;

export const LETTER_HEIGHT = 5;

/** For everything that has no letter. */
const BOX: Pixels = ['oooo', 'o..o', 'o..o', 'o..o', 'oooo'];
const SPACE: Pixels = Array.from({ length: LETTER_HEIGHT }, () => '..');

function readSheet(sheet: string): Map<string, Pixels> {
  const letters = new Map<string, Pixels>([[' ', SPACE]]);
  for (const block of sheet.trim().split('\n\n')) {
    const [names = '', ...rows] = block.split('\n');
    const end = Math.max(...rows.map((row) => row.length));
    const starts = [...names.matchAll(/\S/g)].map(({ index }) => index);
    for (const [i, start] of starts.entries()) {
      const stop = (starts[i + 1] ?? end + 1) - 1;
      letters.set(
        names[start]!,
        rows.map((row) => row.padEnd(end).slice(start, stop).replaceAll(' ', '.')),
      );
    }
  }
  return letters;
}

export const LETTERS: ReadonlyMap<string, Pixels> = readSheet(SHEET);

export const letterOf = (char: string): Pixels => LETTERS.get(char.toUpperCase()) ?? BOX;

/** Writes a line. The letters stand next to each other with one pixel between them. */
export function writeLarge(text: string): Pixels {
  const letters = Array.from(text, letterOf);
  return Array.from({ length: LETTER_HEIGHT }, (_, row) =>
    letters.map((letter) => letter[row]!).join('.'),
  );
}

export const widthOf = (text: string): number => writeLarge(text)[0]!.length;
