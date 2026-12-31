import { FsError } from '../../filesystem/errors.ts';
import { joinPath, segments } from '../../filesystem/path.ts';
import type { FileSystem } from '../../filesystem/vfs.ts';
import { defineCommand } from '../types.ts';

/**
 * Walks an absolute path step by step, so that `nothing/..` does not pass as the place where it
 * started. Throws an `FsError` at the first step that cannot be taken.
 */
function visit(fs: FileSystem, path: string): void {
  let here = '/';
  for (const part of path.split('/')) {
    if (part === '') continue;
    if (fs.stat(here).kind !== 'dir') throw new FsError('ENOTDIR', here);
    if (part === '.') continue;
    here = joinPath(here, part);
    fs.stat(here);
  }
  // A slash at the end asks for a directory.
  if (path.endsWith('/') && fs.stat(here).kind !== 'dir') throw new FsError('ENOTDIR', here);
}

/** The way from one absolute path to another, without any disk. */
export function relativePath(from: string, to: string): string {
  const start = segments(from);
  const end = segments(to);
  let same = 0;
  while (same < start.length && start[same] === end[same]) same++;
  return [...start.slice(same).map(() => '..'), ...end.slice(same)].join('/') || '.';
}

export default defineCommand({
  name: 'realpath',
  summary: 'print where something really is',
  since: '0.2.0',
  description:
    'Turns every path into one that starts at / and has no . and .. in it. Every step of it has to exist, unless --missing is given. With --relative-to it prints the way from that directory instead.',
  args: [{ name: 'path', many: true, complete: 'path' }],
  flags: {
    missing: { short: 'm', summary: 'do not ask whether it exists' },
    'relative-to': { type: 'string', value: 'dir', summary: 'print the way from this directory' },
  },
  examples: [
    { command: 'realpath welcome.txt', note: 'the whole way' },
    { command: 'realpath Projects/../Documents/.', note: 'without the detour' },
    { command: 'realpath --relative-to Documents Projects', note: 'from one to the other' },
    { command: 'realpath -m nowhere/at/all', note: 'it does not have to exist' },
  ],
  macan: 'Under the bed. That is where everything really is.',
  seeAlso: ['pwd', 'dirname', 'basename'],
  run({ args, flags, fs, shell, path, print, complain }) {
    const resolve = (input: string): string | undefined => {
      const full = path(input);
      if (flags.missing) return full;
      // The same as `full`, but with every step still in it.
      const typed =
        input === '~' || input.startsWith('~/')
          ? shell.home + input.slice(1)
          : input.startsWith('/')
            ? input
            : `${shell.cwd}/${input}`;
      try {
        if (input === '') throw new FsError('ENOENT', input);
        visit(fs, typed);
      } catch (error) {
        if (!(error instanceof FsError)) throw error;
        complain(`${input}: ${error.reason}`);
        return undefined;
      }
      return full;
    };

    const base = flags['relative-to'] === undefined ? undefined : resolve(flags['relative-to']);
    if (flags['relative-to'] !== undefined && base === undefined) return;
    for (const input of args) {
      const found = resolve(input);
      if (found !== undefined) print(base === undefined ? found : relativePath(base, found));
    }
  },
});
