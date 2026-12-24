import { useEffect, useRef } from 'react';
import { paletteOf, repaint } from '../mascot/paint.ts';
import { HEIGHT, WIDTH, type Animation, type Pixels } from '../mascot/sprites.ts';
import { useReducedMotion, useTheme } from './machine.ts';

export interface SpriteProps {
  animation: Animation;
  /** Shown instead of the animation. */
  still?: Pixels | undefined;
  scale: number;
  className?: string | undefined;
}

/** Plays one animation on a canvas. Between two frames it does nothing at all. */
export function Sprite({ animation, still, scale, className }: SpriteProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const palette = paletteOf(theme);
    const { frames, timing } = animation;
    if (still || reduced || frames.length === 1) {
      repaint(element, still ?? frames[0]!, palette);
      return;
    }
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      repaint(element, frames[index]!, palette);
      const wait = typeof timing === 'number' ? timing : timing[index % timing.length]!;
      index = (index + 1) % frames.length;
      timer = setTimeout(show, wait);
    };
    show();
    return () => clearTimeout(timer);
  }, [animation, still, theme, reduced]);

  return (
    <canvas
      ref={canvas}
      className={className}
      width={WIDTH}
      height={HEIGHT}
      style={{ width: WIDTH * scale, height: HEIGHT * scale }}
      aria-hidden="true"
    />
  );
}
