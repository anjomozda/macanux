import { beforeEach, describe, expect, it } from 'vitest';
import { seededRng } from '../../core/random.ts';
import { COLUMNS, Snake } from './snake.ts';

const KITTEN = 0;
const CAT = 1;
const TIGER = 2;

describe('snake', () => {
  let game: Snake;
  const start = (level: number) => {
    game = new Snake();
    game.start(level, seededRng(9));
    // Out of the way, unless a test wants him to eat.
    game.fish = { x: 19, y: 19 };
  };
  const step = (count = 1) => {
    for (let i = 0; i < count; i++) game.update(1 / game.speed + 1e-9);
  };
  beforeEach(() => start(CAT));

  it('moves at its own speed, however often it is updated', () => {
    for (let i = 0; i < 100; i++) game.update(1 / game.speed / 100);
    game.update(1e-6);
    expect(game.body[0]).toEqual({ x: 6, y: 10 });
    expect(game.body).toHaveLength(4);
  });

  it('eats, gets longer and counts', () => {
    game.fish = { x: 6, y: 10 };
    step(3);
    expect(game.score).toBe(2);
    expect(game.body).toHaveLength(5);
    expect(game.fish).not.toEqual({ x: 6, y: 10 });
  });

  it('does not turn around on the spot, but remembers quick turns', () => {
    game.input('left');
    step();
    expect(game.body[0]).toEqual({ x: 6, y: 10 });
    game.input('up');
    game.input('left');
    step(2);
    expect(game.body[0]).toEqual({ x: 5, y: 9 });
  });

  it('ends at a wall, except for kittens', () => {
    step(COLUMNS);
    expect(game.over).toBe(true);
    start(KITTEN);
    step(COLUMNS);
    expect(game.over).toBe(false);
    expect(game.body[0]).toEqual({ x: 5, y: 10 });
  });

  it('ends when he bites himself', () => {
    game.fish = { x: 6, y: 10 };
    step(3);
    game.input('up');
    game.input('left');
    game.input('down');
    step(3);
    expect(game.over).toBe(true);
  });

  it('may follow the tip of his own tail', () => {
    game.input('up');
    game.input('left');
    game.input('down');
    step(3);
    expect(game.over).toBe(false);
  });

  it('puts vases where they can be avoided, and lets them hurt', () => {
    start(TIGER);
    expect(game.vases).toHaveLength(9);
    expect(game.vases.every(({ y }) => Math.abs(y - 10) > 1)).toBe(true);
    game.vases = [{ x: 7, y: 10 }];
    step(2);
    expect(game.over).toBe(true);
  });

  it('offers yarn after five fish, and takes it away again', () => {
    for (let i = 0; i < 5; i++) {
      const { x, y } = game.body[0]!;
      game.fish = { x: x + 1, y };
      step();
    }
    expect(game.yarn).toBeDefined();
    game.yarn!.left = 0.01;
    step();
    expect(game.yarn).toBeUndefined();
  });
});
