import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'fire',
  summary: 'warm the terminal',
  since: '0.2.0',
  description:
    'Lights a fire along the bottom of the screen. Every key makes it flare up for a moment. Escape, or a tap, puts it out. If you have asked your device for less motion, the flames hold still.',
  flags: {
    speed: { short: 's', type: 'number', value: '1-9', default: 5, summary: 'how wild it burns' },
  },
  examples: [
    { command: 'fire', note: 'sit down for a while', interactive: true },
    { command: 'fire --speed 2', note: 'a slow evening', interactive: true },
  ],
  macan: 'I will lie exactly this close. Do not move me.',
  seeAlso: ['snow', 'stars', 'matrix'],
  async run({ flags, tty, stderr, signal }) {
    if (!tty) {
      stderr.write('fire: needs a screen\n');
      return 1;
    }
    const speed = Math.min(9, Math.max(1, flags.speed));
    await tty.open('sky', { scene: 'fire', speed }, signal);
    return 0;
  },
});
