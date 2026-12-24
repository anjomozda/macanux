import type { Style } from '../../terminal/ansi.ts';

/** ▄▄▄▄▄▄▄▄▄▄, with the full part brighter. Half blocks leave a gap between two bars. */
export function bar(value: number, style: Style, width = 10): string {
  const full = Math.round((Math.min(100, Math.max(0, value)) / 100) * width);
  return style.green('▄'.repeat(full)) + style.dark('▄'.repeat(width - full));
}

/** Puts a picture next to some lines, or above them when there is no room. */
export function beside(
  picture: readonly string[],
  pictureWidth: number,
  lines: readonly string[],
  columns: number,
): string[] {
  const gap = 3;
  const longest = 34;
  if (columns < pictureWidth + gap + longest) return [...picture, '', ...lines];
  const height = Math.max(picture.length, lines.length);
  const offset = Math.max(0, Math.floor((picture.length - lines.length) / 2));
  return Array.from({ length: height }, (_, row) => {
    const left = picture[row] ?? ' '.repeat(pictureWidth);
    return `${left}${' '.repeat(gap)}${lines[row - offset] ?? ''}`.trimEnd();
  });
}

const signed = (value: number): string => (value > 0 ? `+${value}` : String(value));

/** "Happiness +10", "Friendship +5" … for everything that people can see change. */
export const effectLines = (effect: { happiness?: number; friendship?: number }): string[] =>
  (['happiness', 'friendship'] as const).flatMap((key) =>
    effect[key] ? [`${key[0]!.toUpperCase()}${key.slice(1)} ${signed(effect[key])}`] : [],
  );
