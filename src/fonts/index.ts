import type { Pixels } from '../mascot/sprites.ts';

/**
 * A font is a text file in this directory: a few settings, and then the letters, drawn with `o`
 * below their own names. docs/fonts.md explains the format.
 */
export interface Font {
  /** The character that a pixel is printed with. */
  ink: string;
  /** Columns that every row is further left than the one above it. */
  lean: number;
  /** Rows of every letter. */
  height: number;
  glyphs: ReadonlyMap<string, Pixels>;
}

export function parseFont(source: string): Font {
  const lines = source.replaceAll('\r', '').split('\n');
  const settings = new Map<string, string>();
  let at = 0;
  for (; lines[at]; at++) {
    const [key = '', value = ''] = lines[at]!.split(': ');
    settings.set(key, value);
  }
  const height = Number(settings.get('height'));
  const glyphs = new Map<string, Pixels>();
  while (at < lines.length) {
    const names = lines[at++]!;
    if (!names) continue;
    const rows = Array.from({ length: height }, () => lines[at++] ?? '');
    // A letter reaches from its name to one column before the next name.
    const end = Math.max(...rows.map((row) => row.length));
    const starts = [...names.matchAll(/\S/g)].map(({ index }) => index);
    for (const [i, start] of starts.entries()) {
      const stop = (starts[i + 1] ?? end + 1) - 1;
      glyphs.set(
        names[start]!,
        rows.map((row) => row.padEnd(end).slice(start, stop).replaceAll(' ', '.')),
      );
    }
  }
  // The space has no shape, so nobody has to draw it.
  glyphs.set(
    ' ',
    Array.from({ length: height }, () => '..'),
  );
  return {
    ink: settings.get('ink') ?? '█',
    lean: Number(settings.get('lean') ?? 0),
    height,
    glyphs,
  };
}

const files = import.meta.glob<string>('./*.font', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const FONTS: ReadonlyMap<string, Font> = new Map(
  Object.entries(files)
    .map(([path, source]) => [path.slice(2, -'.font'.length), parseFont(source)] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1)),
);

const BOX = '?';

const glyphsOf = (font: Font, text: string): Pixels[] =>
  Array.from(text, (char) => font.glyphs.get(char.toUpperCase()) ?? font.glyphs.get(BOX)!);

/** Columns that the lean adds to every line. */
const overhang = (font: Font): number => font.lean * (font.height - 1);

/** How many columns a text takes in this font. */
export function fontWidth(font: Font, text: string): number {
  const glyphs = glyphsOf(font, text);
  const letters = glyphs.reduce((sum, rows) => sum + rows[0]!.length + 1, -1);
  return Math.max(0, letters) + overhang(font);
}

/** Writes one line, without colours and without spaces at the ends of the rows. */
export function writeFont(font: Font, text: string): string[] {
  const glyphs = glyphsOf(font, text);
  return Array.from({ length: font.height }, (_, row) => {
    const pixels = glyphs.map((rows) => rows[row]!).join('.');
    const indent = ' '.repeat(font.lean * (font.height - 1 - row));
    return (indent + pixels.replaceAll('o', font.ink).replaceAll('.', ' ')).trimEnd();
  });
}
