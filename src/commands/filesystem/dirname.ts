import { defineCommand } from '../types.ts';

/** Everything in front of the last part of a path. It only looks at the text. */
export function dirName(path: string): string {
  if (/^\/+$/.test(path)) return '/';
  const trimmed = path.replace(/(?<!\/)\/+$/, '');
  const slash = trimmed.lastIndexOf('/');
  if (slash === -1) return '.';
  return trimmed.slice(0, slash + 1).replace(/(?<!\/)\/+$/, '') || '/';
}

export default defineCommand({
  name: 'dirname',
  summary: 'keep the directory part of a path',
  since: '0.2.0',
  description:
    'Prints what stands in front of the last part of a path, and a dot for a name without a slash. It works on the text and never looks at the disk.',
  args: [{ name: 'path', many: true, complete: 'path' }],
  examples: [
    { command: 'dirname /home/anjo/notes.txt', note: 'prints /home/anjo' },
    { command: 'dirname notes.txt /', note: 'a dot and a slash' },
  ],
  macan: 'Where it lives. I know where you live.',
  seeAlso: ['basename'],
  run({ args, print }) {
    for (const path of args) print(dirName(path));
  },
});
