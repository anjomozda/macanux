import { pick, type Rng } from '../../core/random.ts';
import { HEAD, HEAD_BLINK } from '../art.ts';
import type { Action, Frame, Game } from '../types.ts';
import { FISH, stamp, VASE, YARN } from './art.ts';

export const COLUMNS = 20;
export const ROWS = 20;
const TILE = 8;

interface Point {
  x: number;
  y: number;
}

type Direction = 'up' | 'down' | 'left' | 'right';

const STEP: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

interface Level {
  /** Tiles per second at the start. */
  speed: number;
  /** Leaves on one side and comes back on the other. */
  open: boolean;
  vases: number;
  points: number;
}

const LEVELS: readonly Level[] = [
  { speed: 5.5, open: true, vases: 0, points: 1 },
  { speed: 7.5, open: false, vases: 0, points: 2 },
  { speed: 9.5, open: false, vases: 9, points: 3 },
];

const FASTEST = 15;
const YARN_SECONDS = 6;
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/** Snake, but the snake is a cat. He gets longer. Nobody has asked him about it. */
export class Snake implements Game {
  readonly width = COLUMNS * TILE;
  readonly height = ROWS * TILE;
  score = 0;
  over = false;
  /** Head first. */
  body: Point[] = [];
  fish: Point = { x: 0, y: 0 };
  /** Worth more, and does not wait. */
  yarn: (Point & { left: number }) | undefined;
  vases: Point[] = [];
  #level: Level = LEVELS[0]!;
  #direction: Direction = 'right';
  /** Turns that were pressed faster than he moves. */
  #turns: Direction[] = [];
  #grow = 0;
  #eaten = 0;
  #wait = 0;
  #rng: Rng = Math.random;

  start(level: number, rng: Rng): void {
    this.#level = LEVELS[level] ?? LEVELS[0]!;
    this.#rng = rng;
    this.score = 0;
    this.over = false;
    this.body = [5, 4, 3, 2].map((x) => ({ x, y: 10 }));
    this.yarn = undefined;
    this.vases = [];
    this.#direction = 'right';
    this.#turns = [];
    this.#grow = 0;
    this.#eaten = 0;
    this.#wait = 0;
    for (let i = 0; i < this.#level.vases; i++) {
      // Not in his row, because he starts running before anybody can react.
      this.vases.push(this.#free(({ y }) => Math.abs(y - 10) > 1));
    }
    this.fish = this.#free();
  }

  get speed(): number {
    return Math.min(FASTEST, this.#level.speed + this.#eaten * 0.12);
  }

  input(action: Action): void {
    if (action === 'a' || action === 'b') return;
    const last = this.#turns.at(-1) ?? this.#direction;
    const sideways = STEP[last].x === 0 ? STEP[action].x !== 0 : STEP[action].y !== 0;
    if (sideways && this.#turns.length < 3) this.#turns.push(action);
  }

  update(dt: number): void {
    if (this.over) return;
    if (this.yarn && (this.yarn.left -= dt) <= 0) this.yarn = undefined;
    this.#wait += dt;
    while (this.#wait >= 1 / this.speed && !this.over) {
      this.#wait -= 1 / this.speed;
      this.#move();
    }
  }

  #move(): void {
    this.#direction = this.#turns.shift() ?? this.#direction;
    const { x, y } = STEP[this.#direction];
    const head = { x: this.body[0]!.x + x, y: this.body[0]!.y + y };
    const outside = head.x < 0 || head.y < 0 || head.x >= COLUMNS || head.y >= ROWS;
    if (outside && this.#level.open) {
      head.x = (head.x + COLUMNS) % COLUMNS;
      head.y = (head.y + ROWS) % ROWS;
    }
    if (this.#grow > 0) this.#grow--;
    else this.body.pop();
    const crash =
      (outside && !this.#level.open) ||
      [...this.body, ...this.vases].some((part) => same(part, head));
    if (crash) {
      this.over = true;
      return;
    }
    this.body.unshift(head);
    if (same(head, this.fish)) this.#eat(1);
    if (this.yarn && same(head, this.yarn)) {
      this.yarn = undefined;
      this.#eat(5);
    }
  }

  #eat(fish: number): void {
    this.score += fish * this.#level.points;
    this.#grow += Math.min(fish, 3);
    if (fish > 1) return;
    this.#eaten++;
    this.fish = this.#free();
    if (this.#eaten % 5 === 0) this.yarn = { ...this.#free(), left: YARN_SECONDS };
  }

  #free(allowed: (point: Point) => boolean = () => true): Point {
    const taken = new Set(
      [...this.body, ...this.vases, this.fish, ...(this.yarn ? [this.yarn] : [])].map(
        ({ x, y }) => y * COLUMNS + x,
      ),
    );
    const free: Point[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        if (!taken.has(y * COLUMNS + x) && allowed({ x, y })) free.push({ x, y });
      }
    }
    return free.length > 0 ? pick(this.#rng, free) : { x: 0, y: 0 };
  }

  draw(frame: Frame): void {
    const { context, color, time, reducedMotion } = frame;
    context.fillStyle = color('background');
    context.fillRect(0, 0, this.width, this.height);
    context.fillStyle = color('raised');
    for (let y = 0; y < ROWS; y++) {
      for (let x = y % 2; x < COLUMNS; x += 2) context.fillRect(x * TILE, y * TILE, TILE, TILE);
    }

    for (const { x, y } of this.vases) stamp(frame, VASE, x * TILE, y * TILE);
    const bob = !reducedMotion && time % 0.8 < 0.4 ? 1 : 0;
    stamp(frame, FISH, this.fish.x * TILE, this.fish.y * TILE + bob);
    const { yarn } = this;
    // It blinks before it is gone.
    if (yarn && (yarn.left > 2 || yarn.left % 0.4 < 0.25)) {
      stamp(frame, YARN, yarn.x * TILE, yarn.y * TILE);
    }

    for (let i = this.body.length - 1; i > 0; i--) this.#drawBody(frame, i);
    const head = this.body[0]!;
    const eyes = this.over || time % 3.2 < 0.12 ? HEAD_BLINK : HEAD;
    stamp(frame, eyes, head.x * TILE - 1, head.y * TILE - 2);
  }

  #drawBody({ context, color }: Frame, index: number): void {
    const { x, y } = this.body[index]!;
    const inset = this.#inset(index);
    const left = x * TILE + inset;
    const top = y * TILE + inset;
    const size = TILE - 2 * inset;
    context.fillStyle = color('muted');
    context.fillRect(left, top, size, size);
    context.fillStyle = color('surface');
    context.fillRect(left + 1, top + 1, size - 2, size - 2);

    let across = false;
    for (const next of [index - 1, index + 1]) {
      const side = this.#sideOf(index, next);
      if (!side) continue;
      if (side.x !== 0) across = true;
      // From the edge of this part to the edge of the tile: two walls, and an opening.
      const wide = TILE - 2 * inset;
      const open = TILE - 2 * Math.max(inset, this.#inset(next)) - 2;
      const tube = (width: number, depth: number, name: string) => {
        context.fillStyle = color(name);
        const [w, h] = side.x !== 0 ? [depth, width] : [width, depth];
        const middle = (length: number) => (TILE - length) / 2;
        context.fillRect(
          x * TILE + (side.x > 0 ? TILE - w : side.x < 0 ? 0 : middle(w)),
          y * TILE + (side.y > 0 ? TILE - h : side.y < 0 ? 0 : middle(h)),
          w,
          h,
        );
      };
      tube(wide, inset, 'muted');
      tube(open, inset + 1, 'surface');
    }

    // Every few tiles there is a stripe, so that one can see him move.
    if (index % 3 !== 1 || inset > 0) return;
    context.fillStyle = color('dark');
    if (across) context.fillRect(left + 3, top + 1, 2, TILE - 2);
    else context.fillRect(left + 1, top + 3, TILE - 2, 2);
  }

  /** The tail is thinner than the rest of him. */
  #inset(index: number): number {
    return index === this.body.length - 1 ? 2 : 0;
  }

  /** On which side of one part the other one is, also across the edge of the field. */
  #sideOf(index: number, other: number): Point | undefined {
    const from = this.body[index]!;
    const to = this.body[other];
    if (!to) return undefined;
    return Object.values(STEP).find((step) =>
      same(to, {
        x: (from.x + step.x + COLUMNS) % COLUMNS,
        y: (from.y + step.y + ROWS) % ROWS,
      }),
    );
  }
}

export default (): Game => new Snake();
