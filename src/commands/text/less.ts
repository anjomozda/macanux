import { sources } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'less',
  summary: 'read a long text page by page',
  since: '0.1.0',
  aliases: ['more'],
  description:
    'Opens a text on its own screen. Space and b turn the pages, / searches, n goes to the next match and q brings you back. When nobody is watching it behaves like cat.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  examples: [
    { command: 'less welcome.txt', note: 'read a file', interactive: true },
    { command: 'man ls | less', note: 'read the output of a command', interactive: true },
  ],
  macan: 'Less is more. More is also less. I checked.',
  seeAlso: ['cat', 'nano'],
  async run(context) {
    const { args, stdin, stdout, stderr, tty, signal } = context;
    if (args.length === 0 && stdin.isTTY) {
      stderr.write('less: read what? Give it a file, or something through a pipe\n');
      return 1;
    }
    const texts: { name: string; text: string }[] = [];
    for await (const source of sources(context)) texts.push(source);
    const text = texts.map((source) => source.text).join('');
    if (texts.length === 0) return 1;
    if (!tty) {
      stdout.write(text);
      return 0;
    }
    const title = args.length > 0 ? texts.map(({ name }) => name).join(', ') : 'input';
    await tty.open('less', { title, text }, signal);
    return 0;
  },
});
