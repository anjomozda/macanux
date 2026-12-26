import { pick } from '../../core/random.ts';
import type { System } from '../../core/system.ts';
import { wrap } from '../../core/text.ts';
import { defineCommand } from '../types.ts';

const DIRECTORY = '/usr/share/jokes';

/** A good pause is half of the joke. */
const PAUSE = 1400;

/** The last joke of every machine, so that the next one is a different one. */
const told = new WeakMap<System, string>();

export default defineCommand({
  name: 'joke',
  summary: 'tell one',
  since: '0.2.0',
  description: `Tells one of the jokes from ${DIRECTORY}. They are separated by lines with a percent sign, like the sayings of fortune, and a question leaves you a moment to think.`,
  examples: [{ command: 'joke', note: 'only you, me and the cat' }],
  macan: 'I do not laugh. That was a hairball.',
  seeAlso: ['fortune'],
  async run({ fs, system, tty, print, sleep, columns, style }) {
    const jokes = fs
      .readdir(DIRECTORY)
      .flatMap(({ path }) => fs.readText(path).split(/^%$/m))
      .map((joke) => joke.trim())
      .filter(Boolean);
    if (jokes.length === 0) {
      print('Somebody has deleted all of them. That is not funny.');
      return 1;
    }
    const others = jokes.filter((joke) => joke !== told.get(system));
    const joke = pick(system.rng, others.length > 0 ? others : jokes);
    told.set(system, joke);

    const [first = '', ...rest] = joke.split('\n');
    const show = (text: string, paint = style.text) => {
      for (const line of wrap(text, Math.min(columns, 72))) print(paint(line));
    };
    show(first);
    if (rest.length > 0) {
      if (tty) await sleep(PAUSE);
      show(rest.join('\n'), style.bright);
    }
    return 0;
  },
});
