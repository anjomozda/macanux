import { diff, hunks } from '../../core/diff.ts';
import { UsageError } from '../../terminal/errors.ts';
import { byteSources, textOf } from '../_files.ts';
import { defineCommand } from '../types.ts';

const UNFINISHED = '\n\\ No newline at end of file';

/** Lines, where a last one without a newline is not the same as one that has it. */
function linesOf(text: string): string[] {
  const lines = text.split('\n');
  const last = lines.pop()!;
  return last === '' ? lines : [...lines, last + UNFINISHED];
}

const range = ({ start, count }: { start: number; count: number }): string =>
  count === 1 ? String(start) : `${start},${count}`;

export default defineCommand({
  name: 'diff',
  summary: 'show what is different in two files',
  since: '0.2.0',
  description:
    'Compares two files line by line. Lines that are only in the first one start with a minus, those that are only in the second one with a plus, and a few equal lines around them show where you are. The exit status is 0 when the files are equal, 1 when they are not and 2 when something went wrong.',
  args: [
    { name: 'old', complete: 'path', summary: 'a file, or - for standard input' },
    { name: 'new', complete: 'path' },
  ],
  flags: {
    context: {
      short: 'U',
      type: 'number',
      value: 'lines',
      default: 3,
      summary: 'how many equal lines to show around a change',
    },
    brief: { short: 'q', summary: 'only say whether they are different' },
  },
  examples: [
    { command: 'diff /etc/hostname /etc/motd', note: 'two files', status: 1 },
    { command: 'sort ~/.bashrc | diff ~/.bashrc - -U 0', note: 'before and after', status: 1 },
    { command: 'diff -q welcome.txt welcome.txt && echo same', note: 'in a script' },
  ],
  macan: 'You moved my cushion by two centimetres. I noticed.',
  seeAlso: ['sort', 'uniq'],
  async run(context) {
    const { args, flags, print, style } = context;
    if (!Number.isInteger(flags.context) || flags.context < 0) {
      throw new UsageError('--context needs a whole number');
    }
    if (args[0] === '-' && args[1] === '-') throw new UsageError('only one of them can be -');

    const files = [];
    for await (const { name, data } of byteSources(context)) {
      files.push({ name, data, text: textOf(data) });
    }
    const [a, b] = files;
    if (!a || !b) return 2;
    if (a.data.length === b.data.length && a.data.every((byte, i) => byte === b.data[i])) return 0;

    const isText = [a, b].every(({ text }) => text !== undefined && !text.includes('\0'));
    if (flags.brief || !isText) {
      print(`${isText ? '' : 'binary files '}${a.name} and ${b.name} are different`);
      return 1;
    }
    print(style.bold(`--- ${a.name}`));
    print(style.bold(`+++ ${b.name}`));
    for (const hunk of hunks(diff(linesOf(a.text!), linesOf(b.text!)), flags.context)) {
      print(style.muted(`@@ -${range(hunk.a)} +${range(hunk.b)} @@`));
      for (const { kind, item } of hunk.changes) {
        if (kind === 'same') print(` ${item}`);
        else if (kind === 'removed') print(style.error(`-${item}`));
        else print(style.bright(`+${item}`));
      }
    }
    return 1;
  },
});
