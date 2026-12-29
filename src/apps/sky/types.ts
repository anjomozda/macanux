import type { Rng } from '../../core/random.ts';
import type { Theme } from '../../themes/index.ts';

export interface Frame {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  colors: Theme['colors'];
  /** Seconds since the sky was opened. */
  time: number;
  /** 1 to 9. */
  speed: number;
  /** Somebody has asked for less motion. Then `update` is never called. */
  still: boolean;
}

/** Something that can be watched. It knows its own rules, and nothing about the screen. */
export interface Scene {
  /** Moves everything by `dt` seconds, which are never more than a tenth. */
  update(dt: number, speed: number): void;
  /** Paints the whole picture. The background is already there. */
  draw(frame: Frame): void;
  /** A key was pressed. Only for scenes that take keys. */
  feed?(): void;
  /** Begins to end it. */
  quench?(): void;
  /** True when there is nothing left to watch. */
  done?(): boolean;
}

/** What every file in `scenes/` exports. The name of the file is the name of the scene. */
export interface SceneModule {
  /** For people who cannot see it. */
  label: string;
  /** Keys then do something to it, and only Escape or a tap ends it. */
  takesKeys?: boolean;
  /** Called again when the size changes. Sizes are in large pixels. */
  create(width: number, height: number, rng: Rng): Scene;
}
