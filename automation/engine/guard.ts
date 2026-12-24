import type { Git } from './git.ts';
import type { Config } from './types.ts';

const inside = (file: string, places: readonly string[]): boolean =>
  places.some((place) => (place.endsWith('/') ? file.startsWith(place) : file === place));

interface Change {
  mode: string;
  file: string;
}

/** Files that differ between two commits, or between a commit and the index. */
function changes(git: Git, args: readonly string[]): Change[] {
  // Without rename detection, a moved file shows up in both places.
  const fields = git.run(['diff', '--raw', '--no-renames', '-z', ...args]).split('\0');
  const found: Change[] = [];
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const [, mode = ''] = fields[i]!.split(' ');
    found.push({ mode, file: fields[i + 1]! });
  }
  return found;
}

/**
 * What a task has changed although it must not. Tasks cannot touch the workflows, the train,
 * the scripts or the list of dependencies, and with them the rules they are checked by.
 */
export function violations(
  git: Git,
  args: readonly string[],
  config: Pick<Config, 'allowed' | 'generated'>,
  options: { landed?: boolean } = {},
): string[] {
  return changes(git, args).flatMap(({ mode, file }) => {
    if (!['100644', '000000'].includes(mode)) return [`${file} is not an ordinary file`];
    const generated = inside(file, config.generated);
    if (generated) return options.landed ? [] : [`${file} is written by the train`];
    return inside(file, config.allowed) ? [] : [`${file} is off limits for tasks`];
  });
}
