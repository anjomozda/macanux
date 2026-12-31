import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'rain',
  summary: 'let it rain',
  since: '0.2.0',
  description:
    'Fills the screen with rain. Showers get heavier and lighter, drops splash on the ground, and now and then lightning far away shows who sits on the roof. Any key brings you back. If you have asked your device for less motion, the drops hang in the air and there is no lightning.',
  flags: {
    speed: { short: 's', type: 'number', value: '1-9', default: 5, summary: 'how fast it falls' },
  },
  examples: [
    { command: 'rain', note: 'listen with your eyes', interactive: true },
    { command: 'rain --speed 9', note: 'a downpour', interactive: true },
  ],
  macan: 'Wet. I was never on that roof.',
  seeAlso: ['snow', 'stars', 'matrix'],
  async run({ flags, tty, stderr, signal }) {
    if (!tty) {
      stderr.write('rain: needs a screen\n');
      return 1;
    }
    const speed = Math.min(9, Math.max(1, flags.speed));
    await tty.open('sky', { scene: 'rain', speed }, signal);
    return 0;
  },
});
