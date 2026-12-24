import { ROOT_USER } from '../../filesystem/vfs.ts';
import { defineCommand } from '../types.ts';

const PATIENCE = 9;

export default defineCommand({
  name: 'sudo',
  summary: 'ask the administrator to do something',
  since: '0.1.0',
  description:
    'Runs a command with the rights of the administrator, if the administrator agrees. The administrator is a cat.',
  passthrough: true,
  args: [{ name: 'command', optional: true, many: true, complete: 'command' }],
  examples: [{ command: 'sudo cat /etc/shadow', note: 'ask nicely', status: 1 }],
  macan: 'Permission denied. I am the administrator.',
  seeAlso: ['chmod', 'whoami'],
  async run({ args, system, shell, stdin, stdout, stderr, signal, tty }) {
    if (args.length === 0) {
      stderr.write('sudo: do what, exactly?\n');
      return 1;
    }
    const asked = system.stats.bump('sudo.asked');
    const granted = asked % PATIENCE === 0;
    system.events.emit('sudo', { command: args.join(' '), granted });
    if (!granted) {
      stderr.write(`sudo: ${system.fs.actor} is not in the sudoers file. The cat has been told.\n`);
      return 1;
    }
    const root = shell.fork({ fs: shell.fs.as(ROOT_USER) });
    return root.exec(args, { stdin, stdout, stderr, signal, ...(tty ? { tty } : {}) });
  },
});
