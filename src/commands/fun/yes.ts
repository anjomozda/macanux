import { defineCommand } from '../types.ts';

/** Characters written before the others get a turn. */
const BATCH = 4096;
/** Milliseconds between two batches when somebody is watching. */
const PAUSE = 100;

export default defineCommand({
  name: 'yes',
  summary: 'agree, again and again',
  since: '0.2.0',
  description:
    'Prints y, or the text you give it, one line after another until it is stopped. Ctrl+C stops it, and so does the end of a pipe, for example after head has seen enough.',
  passthrough: true,
  args: [{ name: 'text', optional: true, many: true }],
  examples: [
    { command: 'yes | head -n 3', note: 'three times y' },
    { command: 'yes tuna please | head -n 2', note: 'with words of your own' },
    { command: 'yes', note: 'until Ctrl+C', interactive: true },
  ],
  macan: 'No.',
  seeAlso: ['seq', 'echo'],
  async run({ args, stdout, tty, sleep }) {
    const words = args[0] === '--' ? args.slice(1) : args;
    const line = `${words.length > 0 ? words.join(' ') : 'y'}\n`;
    // A person cannot read more than a screen at a time, so there the batches are small.
    const size = tty ? tty.rows * line.length : BATCH;
    const batch = line.repeat(Math.max(1, Math.floor(size / line.length)));
    for (;;) {
      stdout.write(batch);
      await stdout.drain();
      if (tty) await sleep(PAUSE);
    }
  },
});
