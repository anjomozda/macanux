import { useEffect, useRef } from 'react';
import { useMachine, useReducedMotion, useTheme } from '../../ui/machine.ts';
import { useAnyKey } from '../../ui/power/useAnyKey.ts';
import type { AppProps } from '../types.ts';
import css from './Sky.module.css';
import type { Scene, SceneModule } from './types.ts';

/** Screen pixels per drawn pixel. */
const SCALE = 2;
/** Seconds. Whoever was away for longer has missed something. */
const LONGEST_STEP = 0.1;

const files = import.meta.glob<SceneModule>(['./scenes/*.ts', '!./scenes/*.test.ts'], {
  eager: true,
});

/** Draws one of the scenes until somebody presses a key. */
export default function Sky({ params, active, close }: AppProps<{ scene: string; speed: number }>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { system } = useMachine();
  const { colors } = useTheme();
  const still = useReducedMotion();
  const { scene: name, speed } = params;
  const module = files[`./scenes/${name}.ts`];
  if (!module) throw new Error(`There is no ${name} in the sky`);
  useAnyKey(close, 250, active);

  useEffect(() => {
    // Another tab is in front. The browser stops by itself when the whole page is hidden.
    if (!active) return;
    const element = canvas.current!;
    const context = element.getContext('2d', { alpha: false })!;
    let scene: Scene | undefined;
    const resize = () => {
      const width = Math.ceil(element.clientWidth / SCALE);
      const height = Math.ceil(element.clientHeight / SCALE);
      if (width === 0 || height === 0) return;
      if (scene && element.width === width && element.height === height) return;
      element.width = width;
      element.height = height;
      scene = module.create(width, height, system.rng);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);

    const start = performance.now();
    let last = start;
    let request = 0;
    const loop = (now: number) => {
      request = requestAnimationFrame(loop);
      const { width, height } = element;
      if (!still) scene?.update(Math.min(LONGEST_STEP, Math.max(0, now - last) / 1000), speed);
      last = now;
      context.fillStyle = colors.background;
      context.fillRect(0, 0, width, height);
      const time = Math.max(0, now - start) / 1000;
      scene?.draw({ context, width, height, colors, time, speed, still });
    };
    request = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
    };
  }, [active, colors, module, speed, still, system]);

  return (
    <canvas
      ref={canvas}
      className={css.sky}
      role="img"
      aria-label={`${module.label}. Any key ends it`}
    />
  );
}
