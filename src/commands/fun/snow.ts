import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'snow',
  summary: 'let it snow',
  since: '0.2.0',
  description:
    'Fills the screen with falling snow. It drifts with the wind, stays on the ground, and slides away when there is too much of it. Any key brings you back. If you have asked your device for less motion, the flakes hang in the air.',
  flags: {
    speed: { short: 's', type: 'number', value: '1-9', default: 5, summary: 'how fast it falls' },
  },
  examples: [
    { command: 'snow', note: 'look out of the window', interactive: true },
    { command: 'snow --speed 9', note: 'a proper storm', interactive: true },
  ],
  macan: 'Cold, wet and everywhere. I will watch from here.',
  seeAlso: ['stars', 'matrix'],
  async run({ flags, tty, stderr, signal }) {
    if (!tty) {
      stderr.write('snow: needs a screen\n');
      return 1;
    }
    const speed = Math.min(9, Math.max(1, flags.speed));
    await tty.open('sky', { scene: 'snow', speed }, signal);
    return 0;
  },
});
