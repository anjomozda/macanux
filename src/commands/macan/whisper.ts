import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'whisper',
  summary: 'say a name that only he should hear',
  since: '0.1.0',
  hidden: true,
  args: [{ name: 'name' }],
  examples: [{ command: 'whisper nobody', note: 'he will not react', status: 1 }],
  macan: 'Not so loud.',
  seeAlso: ['lives'],
  async run({ args, system, print, style, sleep, shell, stdin, stdout, stderr, signal, tty }) {
    const chapter = system.lives.recall(args[0]!);
    if (!chapter) {
      print('Nothing happens. One ear moves, but it is the wrong name.');
      return 1;
    }
    const isNew = system.lives.unlock(chapter);
    if (isNew) {
      system.macan.wake();
      system.macan.strike('looking', 8);
      system.macan.change({ friendship: 15, happiness: 10 });
      print('Macan stops moving.');
      if (tty) await sleep(1200);
      print(`${style.muted('Macan:')} "Nobody has said that name in a long time."`);
      if (tty) await sleep(1600);
      print();
    }
    return shell.exec(['lives', String(chapter.life)], {
      stdin,
      stdout,
      stderr,
      signal,
      ...(tty ? { tty } : {}),
    });
  },
});
