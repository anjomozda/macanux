import type { Color, Style } from '../terminal/ansi.ts';
import type { Pixels } from './sprites.ts';

/** Fur is as black as the screen, so in text he is drawn by his outline only. */
const INK: Record<string, Color | undefined> = {
  o: 'muted',
  G: 'bright',
  n: 'green',
  w: 'text',
};

/** Draws pixels as text, two rows to a line, with the characters for half blocks. */
export function toBlocks(pixels: Pixels, style: Style, ink = INK): string[] {
  const lines: string[] = [];
  for (let y = 0; y < pixels.length; y += 2) {
    const upper = pixels[y]!;
    const lower = pixels[y + 1] ?? '';
    let line = '';
    for (let x = 0; x < upper.length; x++) {
      const top = ink[upper[x]!];
      const bottom = ink[lower[x] ?? '.'];
      if (top && bottom) {
        line += top === bottom ? style[top]('█') : style.on(bottom, style[top]('▀'));
      } else if (top) line += style[top]('▀');
      else if (bottom) line += style[bottom]('▄');
      else line += ' ';
    }
    lines.push(line);
  }
  return lines;
}

/** Cuts away empty rows and columns around a picture. */
export function trim(pixels: Pixels): Pixels {
  const used = pixels.filter((row) => /[^.]/.test(row));
  const left = Math.min(...used.map((row) => row.search(/[^.]/)));
  const right = Math.max(
    ...used.map((row) => row.length - [...row].reverse().join('').search(/[^.]/)),
  );
  return used.map((row) => row.slice(left, right));
}
