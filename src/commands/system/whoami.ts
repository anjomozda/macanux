import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'whoami',
  summary: 'print who you are',
  since: '0.1.0',
  examples: [{ command: 'whoami', note: 'for the really long nights' }],
  macan: 'You are the ninth. Do not let it go to your head.',
  seeAlso: ['hostname', 'uname'],
  run: ({ fs, print }) => print(fs.actor),
});
