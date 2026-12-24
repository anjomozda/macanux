import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'pwd',
  summary: 'print where you are',
  since: '0.1.0',
  description: 'Prints the full path of the current directory.',
  examples: [{ command: 'pwd', note: 'for when you are lost' }],
  macan: 'You are at the keyboard. In my spot.',
  seeAlso: ['cd'],
  run: ({ cwd, print }) => print(cwd),
});
