/**
 * Macan, pixel by pixel. He is a black cat on a black screen, so most of him is an outline
 * and two eyes. Frames are put together from parts, which keeps new poses short.
 *
 *   .  nothing        X  fur          o  outline
 *   G  eye            P  pupil        n  nose, mouth, closed eyes
 *   w  light, things he plays with
 */
export type Pixels = readonly string[];

const part = (art: string): Pixels => art.replace(/^\n|\n\s*$/g, '').split('\n');

const HEAD = part(`
.o...........o.
oXo.........oXo
oXXo.......oXXo
oXXXoooooooXXXo
oXXXXXXXXXXXXXo
oXXXXXXXXXXXXXo
oXXXXXXXXXXXXXo
oXXXXXXXXXXXXXo
oXXXXXXnXXXXXXo
.oXXXXnXnXXXXo.
..oooXXXXXooo..
`);

/** Ears turned to the sides, for bad moods. */
const HEAD_FLAT = part(`
...............
...............
oo...........oo
oXXooooooooXXXo
.oXXXXXXXXXXXo.
oXXXXXXXXXXXXXo
oXXXXXXXXXXXXXo
oXXXXXXXXXXXXXo
oXXXXXXnXXXXXXo
.oXXXXnnnXXXXo.
..oooXXXXXooo..
`);

const EYES = {
  open: ['GGX.....XGG', 'GGG.....GGG', 'XGG.....GGX'],
  left: ['GGX.....GGX', 'GGX.....GGX', 'GGX.....GGX'],
  right: ['XGG.....XGG', 'XGG.....XGG', 'XGG.....XGG'],
  down: ['XXX.....XXX', 'GGG.....GGG', 'XGG.....GGX'],
  half: ['XXX.....XXX', 'GGG.....GGG', 'XXX.....XXX'],
  closed: ['XXX.....XXX', 'nnn.....nnn', 'XXX.....XXX'],
  happy: ['XGX.....XGX', 'GXG.....GXG', 'XXX.....XXX'],
  angry: ['GXX.....XXG', 'GGX.....XGG', 'GGG.....GGG'],
  wide: ['GGG.....GGG', 'GPG.....GPG', 'GGG.....GGG'],
  odd: ['GGG.....XXX', 'GPG.....GGG', 'GGG.....GPG'],
  crossed: ['GXG.....GXG', 'XGX.....XGX', 'GXG.....GXG'],
} as const satisfies Record<string, Pixels>;

export type Eyes = keyof typeof EYES;

const BODY_SITTING = part(`
...oXXXXXXXo...
..oXXXXXXXXXo..
..oXXXXXXXXXo..
.oXXXXXXXXXXXo.
.oXXXoXXXoXXXo.
.oXXXoXXXoXXXo.
.oXXooXXXooXXo.
.ooooooooooooo.
`);

const TAILS: readonly Pixels[] = [
  part(`
....oo.
...oXXo
....oXo
....oXo
...oXo.
oooXXo.
XXXXo..
oooo...
`),
  part(`
.......
...ooo.
..oXXXo
...ooXo
...oXXo
oooXXo.
XXXXo..
oooo...
`),
  part(`
.......
.......
.......
....ooo
...oXXo
oooXXo.
XXXXo..
oooo...
`),
];

const LOAF = part(`
.........oooooooo...
.......ooXXXXXXXXoo.
......oXXXXXXXXXXXXo
......XXXXXXXXXXXXXo
......XXXXXXXXXXXXXo
......XXXXXXXXXXXXXo
oooooooXXXXXXXXXXXXo
XXXXXXXXXXXXXXXXXXo.
oooooooooooooooooo..
`);

const BODY_WALKING = part(`
.oo.................
oXXo................
oXXo................
.oXXo...............
..oXXoooooooooooo...
...oXXXXXXXXXXXXXo..
....oXXXXXXXXXXXXXo.
....oXXXXXXXXXXXXXo.
....oXXXXXXXXXXXXXo.
....oXXXXXXXXXXXXXo.
`);

/** Four legs, three moments of a step. */
const LEGS: readonly Pixels[] = [
  part(`
....oXXoXXoooXXoXXo.
....oXo.oXo.oXo.oXo.
....oo..oo..oo..oo..
`),
  part(`
...oXXXoooooooXXXXo.
..oXo.oXo...oXo.oXo.
..oo...oo...oo...oo.
`),
  part(`
....oXXXooooooXXXo..
.....oXXo....oXXo...
.....oooo....oooo...
`),
];

const PAWS = part(`
oXo
oXo
ooo
`);

const PAW_UP = part(`
.oo.
oXXo
oXXo
oXXo
`);

const KEYBOARD = part(`
ooooooooooooooooo
owXwXwXwXwXwXwXwo
oXwXwXwXwXwXwXwXo
ooooooooooooooooo
`);

const BALL = part(`
.ww.
wGww
wwww
.ww.
`);

const QUESTION = part(`
.GG.
G..G
..G.
.G..
....
.G..
`);

const EXCLAIM = part(`
G
G
G
G
.
G
`);

const Z = part(`
nnnnn
...n.
..n..
.n...
nnnnn
`);

const Z_SMALL = part(`
nnnn
..n.
.n..
nnnn
`);

const SPINNER: readonly Pixels[] = [
  part('w..\n...\n..n'),
  part('.w.\n...\n.n.'),
  part('..w\n...\nn..'),
  part('...\nn.w\n...'),
];

type Layer = readonly [pixels: Pixels, x: number, y: number];

export const WIDTH = 34;
export const HEIGHT = 22;

/** Stacks parts on one canvas. Later layers cover earlier ones, `.` lets them through. */
export function compose(layers: readonly Layer[], width = WIDTH, height = HEIGHT): Pixels {
  const rows = Array.from({ length: height }, () => Array.from({ length: width }, () => '.'));
  for (const [pixels, left, top] of layers) {
    for (const [y, line] of pixels.entries()) {
      for (const [x, pixel] of [...line].entries()) {
        const row = rows[top + y];
        if (pixel !== '.' && row && left + x >= 0 && left + x < width) row[left + x] = pixel;
      }
    }
  }
  return rows.map((row) => row.join(''));
}

const GROUND = HEIGHT;

const head = (eyes: Eyes, x: number, y: number, pixels: Pixels = HEAD): Layer[] => [
  [pixels, x, y],
  [EYES[eyes], x + 2, y + 5],
];

/** Sitting and looking at you. */
const sitting = (
  eyes: Eyes,
  options: { tail?: number; dy?: number; flat?: boolean; extra?: readonly Layer[] } = {},
): Pixels => {
  const { tail = 0, dy = 0, flat = false, extra = [] } = options;
  const top = GROUND - 18;
  return compose([
    [TAILS[tail]!, 20, GROUND - 8],
    [BODY_SITTING, 8, GROUND - 8],
    ...head(eyes, 8, top + dy, flat ? HEAD_FLAT : HEAD),
    ...extra,
  ]);
};

const sleeping = (breath: 0 | 1, extra: readonly Layer[] = []): Pixels =>
  compose([
    [LOAF, 11, GROUND - 9 + (breath === 1 ? 0 : 0)],
    [breath === 1 ? part('...oooooo...') : part('............'), 18, GROUND - 10],
    ...head('closed', 4, GROUND - 12),
    ...extra,
  ]);

const lying = (eyes: Eyes): Pixels =>
  compose([[LOAF, 11, GROUND - 9], ...head(eyes, 4, GROUND - 12)]);

const upsideDown = (pixels: Pixels): Pixels => [...pixels].reverse();

/** He is on his back, and his paws are looking for the ground. */
const onHisBack = (eyes: Eyes, front: number, back: number): Pixels =>
  compose([
    [PAW_UP, 17, GROUND - 9 - front],
    [PAW_UP, 24, GROUND - 9 - back],
    [upsideDown(LOAF), 11, GROUND - 9],
    [upsideDown(compose(head(eyes, 0, 0), 15, 11)), 4, GROUND - 11],
  ]);

const walking = (step: number, eyes: Eyes = 'open'): Pixels => {
  const bob = step % 2 === 0 ? 0 : 1;
  return compose([
    [LEGS[step === 3 ? 2 : step]!, 2, GROUND - 3],
    [BODY_WALKING, 2, GROUND - 13 + bob],
    ...head(eyes, 17, GROUND - 19 + bob),
  ]);
};

export interface Animation {
  frames: readonly Pixels[];
  /** Milliseconds per frame. One value for all, or one for each. */
  timing: number | readonly number[];
}

const animation = (timing: Animation['timing'], ...frames: Pixels[]): Animation => ({
  frames,
  timing,
});

/** One animation for every pose in `types.ts`. */
export const ANIMATIONS = {
  idle: animation(
    [1400, 260, 1200, 260],
    sitting('open'),
    sitting('open', { tail: 1 }),
    sitting('open', { tail: 2 }),
    sitting('open', { tail: 1 }),
  ),
  sitting: animation(4000, sitting('open')),
  blinking: animation([90, 130, 90], sitting('half'), sitting('closed'), sitting('half')),
  looking: animation(
    [900, 200, 1100, 300],
    sitting('left', { tail: 1 }),
    sitting('open', { tail: 1 }),
    sitting('right', { tail: 1 }),
    sitting('open'),
  ),
  walking: animation(150, walking(0), walking(1), walking(2), walking(1)),
  sleeping: animation(
    [900, 900, 900, 900],
    sleeping(0),
    sleeping(1, [[Z_SMALL, 20, GROUND - 16]]),
    sleeping(0, [
      [Z_SMALL, 20, GROUND - 16],
      [Z, 26, GROUND - 22],
    ]),
    sleeping(1, [[Z, 26, GROUND - 22]]),
  ),
  happy: animation([320, 320], sitting('happy', { tail: 0 }), sitting('happy', { tail: 1, dy: 1 })),
  angry: animation(
    [200, 200],
    sitting('angry', { tail: 0, flat: true }),
    sitting('angry', { tail: 2, flat: true }),
  ),
  confused: animation(
    [700, 700],
    sitting('odd', { tail: 2, extra: [[QUESTION, 26, 1]] }),
    sitting('odd', { tail: 1, extra: [[QUESTION, 26, 2]] }),
  ),
  typing: animation(
    [130, 130],
    sitting('down', {
      extra: [
        [KEYBOARD, 7, GROUND - 4],
        [PAWS, 10, GROUND - 6],
        [PAWS, 18, GROUND - 5],
      ],
    }),
    sitting('down', {
      extra: [
        [KEYBOARD, 7, GROUND - 4],
        [PAWS, 10, GROUND - 5],
        [PAWS, 18, GROUND - 6],
      ],
    }),
  ),
  playing: animation(
    [220, 180, 220, 180],
    sitting('right', { tail: 0, extra: [[BALL, 28, GROUND - 4]] }),
    sitting('right', { tail: 1, extra: [[BALL, 29, GROUND - 8]] }),
    sitting('wide', { tail: 2, extra: [[BALL, 28, GROUND - 12]] }),
    sitting('right', { tail: 1, extra: [[BALL, 27, GROUND - 8]] }),
  ),
  /** Only after catnip. */
  running: animation(65, ...[0, 1, 2, 1].map((step) => walking(step, 'wide'))),
  rolling: animation(
    [170, 170, 170, 170, 170, 170],
    lying('wide'),
    onHisBack('happy', 4, 2),
    onHisBack('wide', 2, 4),
    onHisBack('happy', 4, 2),
    onHisBack('wide', 2, 4),
    lying('happy'),
  ),
  loading: animation(140, ...SPINNER.map((frame) => sitting('half', { extra: [[frame, 27, 4]] }))),
  error: animation(
    [600, 300],
    sitting('crossed', { tail: 2, flat: true, extra: [[EXCLAIM, 27, 2]] }),
    sitting('crossed', { tail: 2, flat: true }),
  ),
  /** Only the eyes are left. */
  hiding: animation(
    [2200, 120, 1500, 120],
    ...(['open', 'closed', 'left', 'closed'] as const).map((eyes) =>
      compose([[EYES[eyes].map((row) => row.replace(/[Xn]/g, '.')), 10, GROUND - 6]]),
    ),
  ),
} as const satisfies Record<string, Animation>;

/** He follows the pointer with his eyes. */
export const GAZE = { left: sitting('left'), right: sitting('right') } as const;

/** Leaves only what glows in the dark. */
export const eyesOnly = (pixels: Pixels): Pixels => pixels.map((row) => row.replace(/[^GP]/g, '.'));

/** The frame used wherever a picture of him has to stand still. */
export const PORTRAIT: Pixels = sitting('open');

/** Head only, for the logo and small icons. */
export const FACE: Pixels = compose(head('open', 0, 0), 15, 11);
