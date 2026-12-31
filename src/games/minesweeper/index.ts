import { defineGame } from '../types.ts';

export default defineGame({
  id: 'minesweeper',
  title: 'Minesweeper',
  summary: 'find the sleeping cats, and do not wake them',
  since: '0.3.0',
  rules:
    'Somewhere under these fields there are cats, asleep. An open field says how many of them lie around it. Mark the cats and open everything else. The first field is always safe, and nobody ever has to guess.',
  controls: [
    ['Arrows', 'move'],
    ['Enter or a click', 'open, or open the rest around a finished number'],
    ['F, right click or a long press', 'mark a cat'],
    ['N', 'new round'],
    ['Esc', 'leave'],
  ],
  touch: 'none',
  levels: ['kitten', 'cat', 'tiger'],
  macan: 'Whoever steps on one of us will hear about it.',
  app: 'minesweeper',
});
