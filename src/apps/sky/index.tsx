import { useEffect, useEffectEvent, useRef } from 'react';
import { useMachine, useReducedMotion, useTheme } from '../../ui/machine.ts';
import { MODIFIERS, useAnyKey } from '../../ui/power/useAnyKey.ts';
import type { AppProps } from '../types.ts';
import css from './Sky.module.css';
import type { Scene, SceneModule } from './types.ts';

/** Screen pixels per drawn pixel. */
const SCALE = 2;
/** Seconds. Whoever was away for longer has missed something. */
const LONGEST_STEP = 0.1;
/** Milliseconds in which the key or tap that opened it may still arrive. */
const DEAF = 250;

const files = import.meta.glob<SceneModule>(['./scenes/*.ts', '!./scenes/*.test.ts'], {
  eager: true,
});

/** Draws one of the scenes until somebody presses a key, or Escape if it takes keys. */
export default function Sky({ params, active, close }: AppProps<{ scene: string; speed: number }>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { system } = useMachine();
  const { colors } = useTheme();
  const still = useReducedMotion();
  const { scene: name, speed } = params;
  const module = files[`./scenes/${name}.ts`];
  if (!module) throw new Error(`There is no ${name} in the sky`);
  const takesKeys = module.takesKeys === true;
  useAnyKey(close, DEAF, active && !takesKeys);
  const leave = useEffectEvent(close);
  /** Set when it is going out, so that it stays that way in a new size. */
  const ending = useRef(false);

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
      if (ending.current) scene.quench?.();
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
      if (ending.current && scene?.done?.()) leave();
    };
    request = requestAnimationFrame(loop);

    const ready = start + DEAF;
    const press = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        // Ctrl+C still interrupts, and switching tabs still works.
        if (MODIFIERS.includes(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (performance.now() < ready) return;
        if (event.key !== 'Escape') return scene?.feed?.();
        if (event.repeat) return;
      } else if (performance.now() < ready) return;
      // Whoever asks twice, or sees no motion, does not wait for the last spark.
      if (ending.current || still) return leave();
      ending.current = true;
      scene?.quench?.();
    };
    if (takesKeys) {
      window.addEventListener('keydown', press, { capture: true });
      window.addEventListener('pointerup', press);
    }
    return () => {
      window.removeEventListener('keydown', press, { capture: true });
      window.removeEventListener('pointerup', press);
      cancelAnimationFrame(request);
      observer.disconnect();
    };
  }, [active, colors, module, speed, still, system, takesKeys]);

  return (
    <canvas
      ref={canvas}
      className={css.sky}
      role="img"
      aria-label={`${module.label}. ${takesKeys ? 'Keys feed it, Escape ends it' : 'Any key ends it'}`}
    />
  );
}
