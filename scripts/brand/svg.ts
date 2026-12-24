import type { Animation, Pixels } from '../../src/mascot/sprites.ts';

export type Colors = Readonly<Record<string, string>>;

/** All pixels with one letter as a single path. Neighbours in a row become one rectangle. */
export function pathOf(pixels: Pixels, letter: string): string {
  let path = '';
  for (const [y, row] of pixels.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== letter) continue;
      let end = x;
      while (row[end + 1] === letter) end++;
      const width = end - x + 1;
      path += `M${x} ${y}h${width}v1h-${width}z`;
      x = end;
    }
  }
  return path;
}

/** Draws pixels, one unit each. Letters without a colour are left out. */
export const draw = (pixels: Pixels, colors: Colors): string =>
  Object.entries(colors)
    .map(([letter, color]) => [pathOf(pixels, letter), color] as const)
    .filter(([path]) => path !== '')
    .map(([path, color]) => `<path fill="${color}" d="${path}"/>`)
    .join('');

export const place = (content: string, x: number, y: number, scale = 1): string =>
  `<g transform="translate(${x} ${y})${scale === 1 ? '' : ` scale(${scale})`}">${content}</g>`;

export interface SvgOptions {
  width: number;
  height: number;
  title: string;
  /** Pixels on the screen for every unit of the drawing. */
  scale?: number;
  style?: string;
  /** Drawings without text and curves stay sharp at every size. */
  crisp?: boolean;
}

export function svg(content: string, options: SvgOptions): string {
  const { width, height, title, scale = 1, style = '', crisp = true } = options;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}"`,
    ` viewBox="0 0 ${width} ${height}" role="img"${crisp ? ' shape-rendering="crispEdges"' : ''}>`,
    `<title>${title}</title>`,
    style && `<style>${style}</style>`,
    content,
    '</svg>\n',
  ].join('');
}

const percent = (value: number): string => `${Number((value * 100).toFixed(3))}%`;

/** Plays several animations one after the other, forever, with nothing but CSS. */
export function animate(
  animations: readonly Animation[],
  colors: Colors,
): { content: string; style: string } {
  const windows = new Map<Pixels, [from: number, to: number][]>();
  let time = 0;
  for (const { frames, timing } of animations) {
    for (const [index, frame] of frames.entries()) {
      const wait = typeof timing === 'number' ? timing : timing[index % timing.length]!;
      // The same picture may come back later. It is drawn only once.
      const known = [...windows.keys()].find((other) => other.join() === frame.join()) ?? frame;
      windows.set(known, [...(windows.get(known) ?? []), [time, time + wait]]);
      time += wait;
    }
  }
  let content = '';
  let style = '';
  for (const [index, [frame, shown]] of [...windows].entries()) {
    const steps = shown.map(([from, to]) => {
      const before = from === 0 ? '' : `0%{opacity:0}`;
      return {
        before,
        on: `${percent(from / time)}{opacity:1}`,
        off: `${percent(to / time)}{opacity:0}`,
      };
    });
    const start = shown[0]![0] === 0 ? '' : '0%{opacity:0}';
    style += `@keyframes f${index}{${start}${steps.map(({ on, off }) => on + off).join('')}}`;
    style += `.f${index}{opacity:${index === 0 ? 1 : 0};animation:f${index} ${time}ms step-end infinite}`;
    content += `<g class="f${index}">${draw(frame, colors)}</g>`;
  }
  style += '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
  return { content, style };
}
