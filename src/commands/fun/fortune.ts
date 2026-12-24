import { pick } from '../../core/random.ts';
import { wrap } from '../../core/text.ts';
import { defineCommand } from '../types.ts';

const DIRECTORY = '/usr/share/fortunes';

export default defineCommand({
  name: 'fortune',
  summary: 'print a piece of questionable wisdom',
  since: '0.1.0',
  description: `Picks a random saying from the files in ${DIRECTORY}. With a file of your own, it picks from that: separate the sayings with lines that contain only a percent sign.`,
  args: [{ name: 'file', optional: true, complete: 'path' }],
  examples: [
    { command: 'fortune', note: 'one for the road' },
    { command: 'fortune /usr/share/fortunes/macanux', note: 'from a certain collection' },
  ],
  macan: 'You will feed a cat soon. This is not a prediction.',
  run({ args, fs, path, system, print, columns }) {
    const files = args[0] ? [path(args[0])] : fs.readdir(DIRECTORY).map((entry) => entry.path);
    const sayings = files
      .flatMap((file) => fs.readText(file).split(/^%$/m))
      .map((saying) => saying.trim())
      .filter(Boolean);
    if (sayings.length === 0) {
      print('The future is empty.');
      return 1;
    }
    for (const line of wrap(pick(system.rng, sayings), Math.min(columns, 72))) print(line);
    return 0;
  },
});
