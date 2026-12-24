import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'reset',
  summary: 'set the terminal back to a clean state',
  since: '0.1.0',
  description:
    'Clears the screen and reads ~/.bashrc again. With --factory it erases the whole machine: files, settings, history, achievements and what Macan remembers. It asks first, because there is no way back.',
  flags: { factory: { summary: 'erase everything and start as a new machine' } },
  examples: [
    { command: 'reset', note: 'a fresh terminal', interactive: true },
    { command: 'reset --factory', note: 'a fresh life', interactive: true },
  ],
  macan: 'You would erase me? I have done this eight times. Go ahead.',
  seeAlso: ['clear', 'backup'],
  async run({ flags, tty, system, shell, fs, print, stderr, signal, stdin, stdout }) {
    if (!flags.factory) {
      tty?.clear();
      shell.aliases.clear();
      const file = shell.path('~/.bashrc');
      if (!fs.isFile(file)) return 0;
      return shell.source(fs.readText(file), { stdin, stdout, stderr, signal });
    }
    if (!tty) {
      stderr.write('reset: --factory needs somebody who can say yes\n');
      return 1;
    }
    print('This erases all files, settings, scores and memories on this machine.');
    print("To keep a copy, answer no and run 'backup' first.");
    const answer = await tty.ask("Type 'erase' to continue: ", signal);
    if (answer?.trim().toLowerCase() !== 'erase') {
      print('Nothing was erased.');
      return 1;
    }
    await system.wipe();
    system.host.reload();
    return 0;
  },
});
