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

export interface TableOptions {
  align?: readonly ('left' | 'right')[];
  gap?: number;
}

/** Aligned rows. The last column is never padded, so it can wrap freely. */
export function table(
  rows: readonly (readonly string[])[],
  { align = [], gap = 2 }: TableOptions = {},
): string[] {
  const widths: number[] = [];
  for (const row of rows) {
    for (const [i, cell] of row.entries()) {
      widths[i] = Math.max(widths[i] ?? 0, visibleWidth(cell));
    }
  }
  return rows.map((row) =>
    row
      .map((cell, i) =>
        i === row.length - 1 && align[i] !== 'right' ? cell : pad(cell, widths[i] ?? 0, align[i]),
      )
      .join(' '.repeat(gap))
      .trimEnd(),
  );
}
