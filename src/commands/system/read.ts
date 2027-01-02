import { UsageError } from '../../terminal/errors.ts';
import { readLine } from '../../terminal/streams.ts';
import { defineCommand } from '../types.ts';

const NAME = /^[A-Za-z_]\w*$/;

/** One word for every name. The last one gets whatever is left, with its spaces. */
function split(line: string, count: number): string[] {
  let rest = line.trim();
  return Array.from({ length: count }, (_, i) => {
    if (i === count - 1) return rest;
    const [, word = '', after = ''] = /^(\S*)\s*(.*)$/s.exec(rest) ?? [];
    rest = after;
    return word;
  });
}

export default defineCommand({
  name: 'read',
  summary: 'ask a question and remember the answer',
  since: '0.2.0',
  description:
    'Reads one line into a variable, from the keyboard or from standard input. With several names the line is split into words, and the last name gets the rest. Without a name it goes into REPLY. When there is nothing left to read, the exit status is 1. In a pipe the variables stay inside the pipe, as in other shells.',
  args: [{ name: 'name', optional: true, many: true, complete: 'variable' }],
  flags: {
    prompt: { short: 'p', type: 'string', value: 'text', summary: 'the question to ask first' },
    silent: { short: 's', summary: 'do not show what is typed' },
  },
  examples: [
    { command: 'read -p "Name? " name', note: 'asks and waits', interactive: true },
    { command: 'read -s -p "Secret: " word', note: 'nobody sees it', interactive: true },
    {
      command: 'echo Macan the cat > who; read first rest < who',
      note: 'from a file',
    },
  ],
  macan: 'You may ask. I do not have to answer.',
  seeAlso: ['export', 'echo'],
  async run({ args, flags, shell, stdin, signal, tty }) {
    const names = args.length > 0 ? args : ['REPLY'];
    const wrong = names.find((name) => !NAME.test(name));
    if (wrong !== undefined) throw new UsageError(`"${wrong}" is not a valid name`);

    // The question is only for a person. A file or a pipe does not need to be asked.
    let line: string | null;
    const question = flags.prompt ?? '';
    if (stdin.isTTY && stdin.ask) line = await stdin.ask(question, { silent: flags.silent });
    else if (stdin.isTTY && tty) line = await tty.ask(question, signal);
    else line = await readLine(stdin);
    // After Ctrl+C nothing changes.
    if (signal.aborted) return 130;

    const values = split(line ?? '', names.length);
    for (const [i, name] of names.entries()) shell.setVariable(name, values[i]!);
    return line === null ? 1 : 0;
  },
});
