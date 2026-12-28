import { FileOutput } from '../../terminal/streams.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'tee',
  summary: 'write down what passes by',
  since: '0.2.0',
  description:
    'Copies standard input to the screen, or to the next command, and into files at the same time. A file that cannot be written does not stop the others.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: { append: { short: 'a', summary: 'add to the end of the files' } },
  examples: [
    { command: 'ls / | tee list.txt', note: 'see it and keep it' },
    { command: 'date | tee -a diary.txt', note: 'one more line' },
    { command: 'fortune | tee a.txt b.txt | wc -w', note: 'in the middle of a pipe' },
  ],
  macan: 'A pipe with a leak. I sit next to it and wait for fish.',
  seeAlso: ['cat'],
  async run(context) {
    const { args, flags, fs, path, stdin, stdout } = context;
    let files: { name: string; output: FileOutput }[] = [];
    /** Whoever fails is reported once and gets nothing more. */
    const each = (work: (output: FileOutput) => void) => {
      files = files.filter(({ name, output }) => attempt(context, name, () => work(output)));
    };
    for (const name of args) {
      attempt(context, name, () => {
        files.push({ name, output: new FileOutput(fs, path(name), flags.append) });
      });
    }
    for (let chunk = await stdin.read(); chunk !== null; chunk = await stdin.read()) {
      const text = chunk;
      each((output) => {
        output.write(text);
        output.close();
      });
      stdout.write(text);
      await stdout.drain();
    }
  },
});
