import { ShellExit } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'exit',
  summary: 'leave this terminal tab',
  since: '0.1.0',
  aliases: ['logout'],
  description:
    'Closes the current tab. In the last tab it switches the machine off, because there is nothing left to do. Ctrl+D on an empty line does the same.',
  args: [{ name: 'status', optional: true, summary: 'a number from 0 to 255' }],
  examples: [{ command: 'exit', note: 'goodbye', interactive: true }],
  macan: 'Leaving? I was about to move. No, I was not.',
  seeAlso: ['shutdown'],
  run({ args, shell }) {
    throw new ShellExit(args[0] === undefined ? shell.status : Number(args[0]) & 255);
  },
});
