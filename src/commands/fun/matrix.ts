import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'matrix',
  summary: 'watch it rain',
  since: '0.1.0',
  aliases: ['cmatrix'],
  description:
    'Fills the screen with falling characters. Any key brings you back. If you have asked your device for less motion, the rain falls slowly.',
  flags: {
    speed: { short: 's', type: 'number', value: '1-9', default: 5, summary: 'how fast it falls' },
  },
  examples: [
    { command: 'matrix', note: 'follow the black cat', interactive: true },
    { command: 'matrix --speed 9', note: 'in a hurry', interactive: true },
  ],
  macan: 'There is no spoon. There is no bowl either. Fix that.',
  async run({ flags, tty, stderr, signal }) {
    if (!tty) {
      stderr.write('matrix: needs a screen\n');
      return 1;
    }
    await tty.open('matrix', { speed: Math.min(9, Math.max(1, flags.speed)) }, signal);
    return 0;
  },
});
