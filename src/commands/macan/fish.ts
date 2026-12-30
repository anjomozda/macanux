import { pickWeighted, randomInt } from '../../core/random.ts';
import { CATCHES, putInFridge } from '../../mascot/fridge.ts';
import { defineCommand } from '../types.ts';

/** Milliseconds to pull after the bite, for every choice of the setting. */
const WINDOW = { normal: 2500, long: 8000, endless: undefined } as const;

export default defineCommand({
  name: 'fish',
  summary: 'catch dinner, if you have the patience',
  since: '0.2.0',
  description:
    "Throws the line. Wait for the bite, then press Enter. Too early and too late both lose it. The catch goes to ~/.macan/fridge, and feed serves it. When you need more time, try 'settings fishing long' or 'endless'. Ctrl+D packs up.",
  args: [],
  examples: [{ command: 'fish', note: 'quietly', interactive: true }],
  macan: 'You sit still and wait for food. Finally you are learning.',
  seeAlso: ['feed', 'settings'],
  async run({ tty, system, fs, shell, print, style, stderr, sleep, signal }) {
    if (!tty) {
      stderr.write('fish: needs somebody to hold the rod\n');
      return 1;
    }
    const rod = new AbortController();
    const drop = () => rod.abort();
    signal.addEventListener('abort', drop, { once: true });
    try {
      print('The line is in the water.');
      print('Press Enter when something bites.');
      const pull = tty.ask('', rod.signal).then((line) => (line === null ? 'left' : 'pulled'));
      const early = await Promise.race([
        pull,
        sleep(randomInt(system.rng, 2000, 8000)).then(() => 'bite' as const),
      ]);
      if (early === 'left') {
        print('You pack up the rod.');
        return 0;
      }
      if (early === 'pulled') {
        print('Too early. There was nothing on it yet.');
        return 1;
      }

      print(style.bright('Something bites. Pull now.'));
      const window = WINDOW[system.settings.get().fishing];
      const answer = await Promise.race(
        window === undefined ? [pull] : [pull, sleep(window).then(() => 'late' as const)],
      );
      if (answer === 'left') {
        print('You pack up the rod.');
        return 0;
      }
      if (answer === 'late') {
        print('Too late. It took the bait and left.');
        return 1;
      }

      const caught = pickWeighted(system.rng, CATCHES, (item) => item.weight);
      putInFridge(fs, shell.home, caught.name);
      print(`You caught ${style.green(caught.served)}.`);
      print(`It is in the fridge: ${style.command(`feed ${caught.name}`)}`);
      if (caught.name === 'leviathan') {
        system.macan.say('I have seen that one before. It owes me.', 'looking');
      }
      return 0;
    } finally {
      signal.removeEventListener('abort', drop);
      // Stops asking for Enter when the fish did not wait for it.
      drop();
    }
  },
});
