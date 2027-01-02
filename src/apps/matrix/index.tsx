import { useEffect, useRef } from 'react';
import { pick } from '../../core/random.ts';
import { ANIMATIONS, PORTRAIT, type Pixels } from '../../mascot/sprites.ts';
import type { Theme } from '../../themes/index.ts';
import { useMachine, useReducedMotion, useTheme } from '../../ui/machine.ts';
import { useAnyKey } from '../../ui/power/useAnyKey.ts';
import type { AppProps } from '../types.ts';
import css from './Matrix.module.css';
import { GLYPH_HEIGHT, GLYPH_WIDTH, inventGlyph, SIGNS } from './glyphs.ts';
import { LEVELS, Rain } from './rain.ts';

/** Screen pixels per drawn pixel. */
const SCALE = 2;
const CELL_WIDTH = GLYPH_WIDTH + 3;
const CELL_HEIGHT = GLYPH_HEIGHT + 3;
const INVENTED = 59;
/** How strong the light of each level is. */
const LIGHT = [0, 0.1, 0.18, 0.3, 0.46, 0.68, 0.95, 1];

const SITTING = PORTRAIT;
const BLINK: Pixels = ANIMATIONS.blinking.frames[1]!;
const LOOKS: readonly Pixels[] = [SITTING, SITTING, ...ANIMATIONS.looking.frames];

export default function Matrix({ params, active, close }: AppProps<{ speed: number }>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { system } = useMachine();
  const theme = useTheme();
  const reduced = useReducedMotion();
  useAnyKey(close, 250, active);

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext('2d', { alpha: false })!;
    const { rng } = system;
    const atlas = drawAtlas(theme, [
      ...SIGNS,
      ...Array.from({ length: INVENTED }, () => inventGlyph(rng)),
    ]);
    const wait = reduced ? 420 : 105 - params.speed * 9;
    let rain: Rain;
    let cat: ReturnType<typeof silhouette> | undefined;
    let eyes: Pixels | undefined;
    let untilLook = 3200;

    const resize = () => {
      const width = Math.ceil(element.clientWidth / SCALE);
      const height = Math.ceil(element.clientHeight / SCALE);
      if (width === 0 || (element.width === width && element.height === height)) return;
      element.width = width;
      element.height = height;
      context.fillStyle = theme.colors.background;
      context.fillRect(0, 0, width, height);
      rain = new Rain({
        columns: Math.ceil(width / CELL_WIDTH),
        rows: Math.ceil(height / CELL_HEIGHT),
        glyphs: SIGNS.length + INVENTED,
        rng,
      });
      cat = silhouette(context, theme, width, height);
    };

    const step = () => {
      for (const cell of rain.step()) {
        const column = cell % rain.columns;
        const row = Math.floor(cell / rain.columns);
        context.drawImage(
          atlas,
          rain.glyphs[cell]! * CELL_WIDTH,
          rain.levels[cell]! * CELL_HEIGHT,
          CELL_WIDTH,
          CELL_HEIGHT,
          column * CELL_WIDTH,
          row * CELL_HEIGHT,
          CELL_WIDTH,
          CELL_HEIGHT,
        );
      }
      // It does not rain where he sits. The drops behind him light up his edges.
      untilLook -= wait;
      if (untilLook <= 0) {
        const blinking = eyes !== undefined && eyes !== BLINK && rng() < 0.5;
        eyes = blinking ? BLINK : pick(rng, LOOKS);
        untilLook = blinking ? 130 : 1200 + rng() * 4200;
      }
      cat?.draw(eyes ?? BLINK, rain);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      if (time - last < wait) return;
      // After a pause in a background tab there is nothing to catch up with.
      last = time - last > wait * 3 ? time : last + wait;
      step();
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [system, theme, reduced, params.speed]);

  return (
    <canvas
      ref={canvas}
      className={css.rain}
      role="img"
      aria-label="Falling green characters. A black cat sits in the rain and does not get wet. Any key ends it"
    />
  );
}

/** All characters in all brightnesses, drawn once. */
function drawAtlas(theme: Theme, glyphs: readonly (readonly string[])[]): HTMLCanvasElement {
  const atlas = document.createElement('canvas');
  atlas.width = glyphs.length * CELL_WIDTH;
  atlas.height = (LEVELS + 1) * CELL_HEIGHT;
  const context = atlas.getContext('2d')!;
  context.fillStyle = theme.colors.background;
  context.fillRect(0, 0, atlas.width, atlas.height);
  for (let level = 1; level <= LEVELS; level++) {
    context.globalAlpha = LIGHT[level]!;
    context.fillStyle = level === LEVELS ? theme.colors.text : theme.colors.green;
    for (const [index, glyph] of glyphs.entries()) {
      for (const [y, row] of glyph.entries()) {
        for (let x = 0; x < row.length; x++) {
          if (row[x] !== '#') continue;
          context.fillRect(index * CELL_WIDTH + 1 + x, level * CELL_HEIGHT + 1 + y, 1, 1);
        }
      }
    }
  }
  return atlas;
}

function silhouette(
  context: CanvasRenderingContext2D,
  theme: Theme,
  width: number,
  height: number,
) {
  const size = Math.max(3, Math.floor(Math.min((height * 0.52) / 22, (width * 0.72) / 34)));
  const left = Math.round((width - 34 * size) / 2);
  const top = height - 22 * size;
  const { background, bright, green } = theme.colors;

  const lightBehind = ({ levels, columns, rows }: Rain, x: number, y: number): number => {
    const column = Math.floor((x + size / 2) / CELL_WIDTH);
    const row = Math.floor((y + size / 2) / CELL_HEIGHT);
    if (column < 0 || column >= columns || row >= rows) return 0;
    return LIGHT[levels[row * columns + column]!]! * 0.6;
  };

  return {
    draw(pixels: Pixels, rain: Rain) {
      for (const [index, line] of pixels.entries()) {
        const y = top + index * size;
        for (let column = 0; column < line.length; column++) {
          const pixel = line[column]!;
          if (pixel === '.') continue;
          const x = left + column * size;
          context.globalAlpha = 1;
          context.fillStyle = pixel === 'G' ? bright : background;
          context.fillRect(x, y, size, size);
          if (pixel !== 'n' && pixel !== 'o') continue;
          context.globalAlpha = pixel === 'n' ? 0.32 : lightBehind(rain, x, y);
          context.fillStyle = green;
          context.fillRect(x, y, size, size);
        }
      }
      context.globalAlpha = 1;
    },
  };
}
