import { sources, splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'cat',
  summary: 'print files',
  since: '0.1.0',
  description:
    'Prints one file after another. When its output goes to a file and it gets nothing to read, it takes what you type: finish with Ctrl+D. On its own it calls somebody else.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: { number: { short: 'n', summary: 'number the lines' } },
  examples: [
    { command: 'cat welcome.txt', note: 'read a file' },
    { command: 'cat -n ~/.bashrc', note: 'with line numbers' },
    { command: 'cat > note.txt', note: 'write one, Ctrl+D to finish', interactive: true },
  ],
  macan: 'Yes?',
  seeAlso: ['less', 'head', 'tail', 'nano'],
  async run(context) {
    const { args, flags, stdin, stdout, style, system, complain } = context;
    if (args.length === 0 && stdin.isTTY && stdout.isTTY) {
      system.events.emit('attention', { kind: 'call' });
      return;
    }
    let number = 0;
    for await (const { name, text } of sources(context)) {
      if (stdout.isTTY && text.includes('\0')) {
        complain(`${name}: this is not text. Try 'file' or 'download'`);
        continue;
      }
      if (flags.number) {
        for (const line of splitLines(text)) {
          stdout.write(`${style.muted(String(++number).padStart(6))}  ${line}\n`);
        }
        continue;
      }
      // A missing newline at the end would glue the prompt to the text.
      stdout.write(stdout.isTTY && text !== '' && !text.endsWith('\n') ? `${text}\n` : text);
    }
  },
});
