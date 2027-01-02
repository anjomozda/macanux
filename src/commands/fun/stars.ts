import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'stars',
  summary: 'fly through space',
  since: '0.2.0',
  description:
    'Fills the screen with stars and flies through them. Any key brings you back. If you have asked your device for less motion, the stars stand still and twinkle.',
  flags: {
    speed: { short: 's', type: 'number', value: '1-9', default: 5, summary: 'how fast you fly' },
  },
  examples: [
    { command: 'stars', note: 'take off', interactive: true },
    { command: 'stars --speed 1', note: 'enjoy the view', interactive: true },
  ],
  macan: 'Two of them never come any closer. Do not worry about it.',
  seeAlso: ['matrix'],
  async run({ flags, tty, stderr, signal }) {
    if (!tty) {
      stderr.write('stars: needs a screen\n');
      return 1;
    }
    const speed = Math.min(9, Math.max(1, flags.speed));
    await tty.open('sky', { scene: 'stars', speed }, signal);
    return 0;
  },
});
