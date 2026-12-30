import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

/** The last part of a path, the way the original sees it. It only looks at the text. */
export function baseName(path: string, suffix = ''): string {
  if (/^\/+$/.test(path)) return '/';
  const trimmed = path.replace(/(?<!\/)\/+$/, '');
  const name = trimmed.slice(trimmed.lastIndexOf('/') + 1);
  // A name that is nothing but the suffix stays.
  return suffix && name !== suffix && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
}

export default defineCommand({
  name: 'basename',
  summary: 'keep only the last part of a path',
  since: '0.2.0',
  description:
    'Prints what stands after the last slash. A second argument is an ending that is cut off as well. With -a or -s every argument is a path. It works on the text and never looks at the disk.',
  args: [{ name: 'path', many: true, complete: 'path' }],
  flags: {
    all: { short: 'a', summary: 'every argument is a path' },
    suffix: { short: 's', type: 'string', value: 'ending', summary: 'cut this ending off all' },
  },
  examples: [
    { command: 'basename /home/anjo/notes.txt .txt', note: 'prints notes' },
    { command: 'basename -a /etc/motd /etc/hosts', note: 'two at once' },
    { command: 'basename -s .md a.md b/c.md', note: 'without the ending' },
  ],
  macan: 'Only the last part matters. Ask my tail.',
  seeAlso: ['dirname'],
  run({ args, flags, print }) {
    const many = flags.all || flags.suffix !== undefined;
    if (!many && args.length > 2) {
      throw new UsageError(`too many arguments, starting at "${args[2]!}". Use -a for many paths`);
    }
    const paths = many ? args : args.slice(0, 1);
    const suffix = flags.suffix ?? (many ? '' : args[1]);
    for (const path of paths) print(baseName(path, suffix));
  },
});
