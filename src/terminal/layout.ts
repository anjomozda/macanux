import { wrap } from '../core/text.ts';
import { stripAnsi } from './ansi.ts';

const isWide = (code: number): boolean =>
  (code >= 0x1100 && code <= 0x115f) ||
  (code >= 0x2e80 && code <= 0xa4cf) ||
  (code >= 0xac00 && code <= 0xd7a3) ||
  (code >= 0xf900 && code <= 0xfaff) ||
  (code >= 0xfe30 && code <= 0xfe6f) ||
  (code >= 0xff00 && code <= 0xff60) ||
  (code >= 0x1f300 && code <= 0x1faff);

/** How many columns a text takes on screen. */
export function visibleWidth(text: string): number {
  let width = 0;
  for (const char of stripAnsi(text)) {
    if (/\p{Mn}/u.test(char)) continue;
    width += isWide(char.codePointAt(0) ?? 0) ? 2 : 1;
  }
  return width;
}

export function pad(text: string, width: number, align: 'left' | 'right' = 'left'): string {
  const space = ' '.repeat(Math.max(0, width - visibleWidth(text)));
  return align === 'left' ? text + space : space + text;
}

/** Lays items out in columns, reading top to bottom like `ls`. */
export function columnize(items: readonly string[], width: number, gap = 2): string[] {
  if (items.length === 0) return [];
  const widths = items.map(visibleWidth);
  for (let rows = 1; rows < items.length; rows++) {
    const columns: number[] = [];
    for (let i = 0; i < items.length; i += rows) {
      columns.push(Math.max(...widths.slice(i, i + rows)));
    }
    const total = columns.reduce((sum, column) => sum + column + gap, -gap);
    if (total > width) continue;
    return Array.from({ length: rows }, (_, row) =>
      columns
        .map((column, index) => pad(items[index * rows + row] ?? '', column))
        .join(' '.repeat(gap))
        .trimEnd(),
    );
  }
  return [...items];
}

const ESCAPE_OR_LETTER = /\u001b(?:\[[\d;]*m|\]8;[^\u001b]*\u001b\\)|\S/gu;

/** Wraps between words like `wrap`. Colours and links go on where the line was broken. */
export function wrapStyled(text: string, width: number): string[] {
  if (visibleWidth(text) <= width) return [text];
  // The wrapped lines have the same letters in the same order, only without the escapes.
  const parts = text.match(ESCAPE_OR_LETTER) ?? [];
  let at = 0;
  const lines = wrap(stripAnsi(text), width).map((line) => {
    let styled = '';
    for (const char of line) {
      if (char === ' ') {
        styled += char;
        continue;
      }
      while (parts[at]?.startsWith('\u001b')) styled += parts[at++];
      styled += parts[at++] ?? char;
    }
    return styled;
  });
  lines[lines.length - 1] += parts.slice(at).join('');
  return lines;
}

export interface TableOptions {
  align?: readonly ('left' | 'right')[];
  gap?: number;
  /** The screen it has to fit on. The last column wraps, or moves below the others. */
  width?: number | undefined;
}

/** With less room than this, words are more readable on a line of their own. */
const NARROWEST = 14;

/** Aligned rows. The last column is never padded. */
export function table(
  rows: readonly (readonly string[])[],
  { align = [], gap = 2, width = Infinity }: TableOptions = {},
): string[] {
  const widths: number[] = [];
  for (const row of rows) {
    for (const [i, cell] of row.entries()) {
      widths[i] = Math.max(widths[i] ?? 0, visibleWidth(cell));
    }
  }
  const last = widths.length - 1;
  const indent = widths.slice(0, last).reduce((sum, column) => sum + column + gap, 0);
  const fits = indent + (widths[last] ?? 0) <= width;
  const below = !fits && width - indent < NARROWEST;

  return rows.flatMap((row) => {
    const cells = row.map((cell, i) =>
      i === row.length - 1 && align[i] !== 'right' ? cell : pad(cell, widths[i] ?? 0, align[i]),
    );
    const line = cells.join(' '.repeat(gap)).trimEnd();
    if (fits || row.length <= last || last === 0 || visibleWidth(line) <= width) return [line];
    const start = cells.slice(0, last).join(' '.repeat(gap));
    const space = ' '.repeat(below ? 4 : indent);
    const text = wrapStyled(row[last]!, Math.max(1, width - space.length));
    if (below) return [start.trimEnd(), ...text.map((part) => space + part)];
    return text.map((part, i) => (i === 0 ? start + ' '.repeat(gap) : space) + part);
  });
}
