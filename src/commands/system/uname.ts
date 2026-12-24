import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'uname',
  summary: 'print the name of the system',
  since: '0.1.0',
  flags: {
    all: { short: 'a', summary: 'print everything' },
    nodename: { short: 'n', summary: 'the name of this machine' },
    release: { short: 'r', summary: 'the version of the system' },
    machine: { short: 'm', summary: 'what it runs on' },
  },
  examples: [
    { command: 'uname', note: 'just the name' },
    { command: 'uname -a', note: 'the whole introduction' },
  ],
  macan: 'You are a human. That is all I need to know.',
  seeAlso: ['version', 'neofetch', 'hostname'],
  run({ flags, system, shell, print }) {
    const node = shell.variable('HOSTNAME') ?? 'macanux';
    const machine = system.host.browser.split(' ')[0]!.toLowerCase();
    if (flags.all) {
      print(
        `Macanux ${node} ${system.version} #${__BUILD_ID__} ${__BUILD_DATE__.slice(0, 10)} ${machine}`,
      );
      return;
    }
    const parts: string[] = [];
    if (flags.nodename) parts.push(node);
    if (flags.release) parts.push(system.version);
    if (flags.machine) parts.push(machine);
    print(parts.length > 0 ? parts.join(' ') : 'Macanux');
  },
});
