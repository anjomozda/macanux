import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'hostname',
  summary: 'print the name of this machine',
  since: '0.1.0',
  examples: [{ command: 'hostname', note: 'where you are' }],
  seeAlso: ['whoami', 'uname'],
  run: ({ fs, print }) => print(fs.readText('/etc/hostname').trim()),
});
