import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'source',
  summary: 'run the lines of a file in this shell',
  since: '0.1.0',
  aliases: ['.'],
  description:
    'Reads a file and runs it line by line, as if you had typed it. Unlike a script, it can change your variables, aliases and directory.',
  args: [{ name: 'file', complete: 'path' }],
  examples: [{ command: 'source ~/.bashrc', note: 'apply what you just edited' }],
  seeAlso: ['alias', 'export'],
  run: (context) =>
    context.shell.source(context.fs.readText(context.path(context.args[0]!)), {
      stdin: context.stdin,
      stdout: context.stdout,
      stderr: context.stderr,
      signal: context.signal,
      ...(context.tty ? { tty: context.tty } : {}),
    }),
});
