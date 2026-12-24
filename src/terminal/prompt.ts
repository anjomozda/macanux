import { formatDate } from '../core/dates.ts';
import { basename, tildify } from '../filesystem/path.ts';
import { ansi } from './ansi.ts';
import type { Shell } from './shell.ts';

export const DEFAULT_PROMPT = '\\u@\\h:\\w\\$ ';

/** Fills in `$PS1`: \u user, \h host, \w path, \W directory, \t time, \d date, \$ the dollar. */
export function renderPrompt(shell: Shell): string {
  const template = shell.variable('PS1') || DEFAULT_PROMPT;
  const { system, cwd, home } = shell;
  const directory = tildify(cwd, home);
  const values: Record<string, () => string> = {
    u: () => ansi.green(shell.fs.actor),
    h: () => ansi.green(shell.variable('HOSTNAME') ?? 'macanux'),
    w: () => ansi.bright(directory),
    W: () => ansi.bright(directory === '~' ? '~' : basename(cwd)),
    t: () => formatDate(system.now(), '%T'),
    A: () => formatDate(system.now(), '%R'),
    d: () => formatDate(system.now(), '%a %b %d'),
    $: () => '$',
    s: () => 'msh',
    n: () => '\n',
    '\\': () => '\\',
  };
  const text = template.replace(/\\(.)/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key]!() : match,
  );
  // The usual prompt stays one colour, so that `anjo@macanux` reads as one name.
  return text.replaceAll('\u001b[39m@\u001b[32m', '@');
}
