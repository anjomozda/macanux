import type { Theme } from '../themes/types.ts';
import { HEIGHT, WIDTH, type Pixels } from './sprites.ts';

export type Palette = Readonly<Record<string, string>>;

export const paletteOf = ({ colors }: Pick<Theme, 'colors'>): Palette => ({
  X: colors.surface,
  o: colors.muted,
  G: colors.bright,
  P: colors.background,
  n: colors.green,
  w: colors.text,
});

/** Draws one pixel per pixel. The page scales the canvas up without blurring it. */
export function paint(
  context: CanvasRenderingContext2D,
  pixels: Pixels,
  palette: Palette,
  left = 0,
  top = 0,
): void {
  for (const [y, row] of pixels.entries()) {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]!];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(left + x, top + y, 1, 1);
    }
  }
}

export function repaint(canvas: HTMLCanvasElement, pixels: Pixels, palette: Palette): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, WIDTH, HEIGHT);
  paint(context, pixels, palette);
}
