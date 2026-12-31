export type Action = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';

interface Described {
  /** Also the name of its command and of its directory. */
  id: string;
  title: string;
  summary: string;
  since: string;
  /** For the manual page and the start screen. */
  rules: string;
  controls: readonly (readonly [keys: string, action: string])[];
  /** Which buttons touch screens get. */
  touch: 'dpad' | 'none';
  levels: readonly string[];
  macan?: string;
}

/** A game that draws a picture and moves by itself. It plays in the arcade. */
export interface PictureGame extends Described {
  load(): Promise<{ default: () => Game }>;
  app?: never;
}

/** A game made of buttons and text has an app of its own, in `src/apps/`. */
export interface BoardGame extends Described {
  app: string;
  load?: never;
}

export type GameDefinition = PictureGame | BoardGame;

export interface Frame {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Resolves a theme colour such as `green`. */
  color: (name: string) => string;
  /** Seconds since the game was opened, for small animations. */
  time: number;
  reducedMotion: boolean;
}

/** One running game. It never touches the keyboard, storage or React by itself. */
export interface Game {
  /** Size of the playfield in its own pixels. The host scales it up without blurring. */
  readonly width: number;
  readonly height: number;
  readonly score: number;
  readonly over: boolean;
  start(level: number, rng: () => number): void;
  input(action: Action): void;
  /** Moves the game forward by `dt` seconds. */
  update(dt: number): void;
  draw(frame: Frame): void;
}

export const defineGame = (game: GameDefinition): GameDefinition => game;
