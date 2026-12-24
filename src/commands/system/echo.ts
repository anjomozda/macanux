import { defineCommand } from '../types.ts';

const ESCAPES: Record<string, string> = { n: '\n', t: '\t', '\\': '\\', e: '\u001b', '0': '\0' };

export default defineCommand({
  name: 'echo',
  summary: 'print text',
  since: '0.1.0',
  description:
    'Prints its arguments, separated by single spaces. Variables such as $USER are replaced by the shell before echo sees them, unless they are in single quotes.',
  passthrough: true,
  args: [{ name: 'text', optional: true, many: true }],
  flags: {
    'no-newline': { short: 'n', summary: 'do not start a new line afterwards' },
    escapes: { short: 'e', summary: String.raw`understand \n, \t and \e` },
  },
  examples: [
    { command: 'echo "Hello, $USER"', note: 'text with a variable' },
    { command: 'echo milk >> ~/list.txt', note: 'add a line to a file' },
    { command: String.raw`echo -e "one\ntwo"`, note: 'two lines' },
  ],
  macan: 'I say a thing, and the thing comes back. Finally, somebody who listens.',
  run({ args, flags, stdout }) {
    let text = args.join(' ');
    if (flags.escapes) {
      text = text.replace(/\\([nte0\\])/g, (_, char: string) => ESCAPES[char] ?? char);
    }
    stdout.write(flags['no-newline'] ? text : `${text}\n`);
  },
});
