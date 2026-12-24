import { defineGame } from '../types.ts';

export default defineGame({
  id: 'snake',
  title: 'Snake',
  summary: 'a cat that gets longer with every fish',
  since: '0.1.0',
  rules:
    'Eat fish, get longer, do not bite yourself. Balls of yarn are worth five fish, but they do not wait. As a kitten you can leave on one side and come back on the other. A cat has walls. A tiger has walls and vases.',
  controls: [
    ['Arrows or WASD', 'turn'],
    ['P', 'pause'],
    ['Esc', 'leave'],
  ],
  touch: 'dpad',
  levels: ['kitten', 'cat', 'tiger'],
  macan: 'It is not a snake. It is me, and I have been eating.',
  load: () => import('./snake.ts'),
});
