/** Pure helpers for absolute, slash-separated paths. Nothing here touches the disk. */

export const HOME = '/home/anjo';

export function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return `/${out.join('/')}`;
}

/** Resolves `path` against `cwd`. A leading `~` is the home directory. */
export function resolvePath(cwd: string, path: string, home: string = HOME): string {
  if (path === '~' || path.startsWith('~/')) return normalize(home + path.slice(1));
  return normalize(path.startsWith('/') ? path : `${cwd}/${path}`);
}

export const segments = (path: string): string[] => path.split('/').filter(Boolean);

export const joinPath = (...parts: string[]): string => normalize(parts.join('/'));

export function dirname(path: string): string {
  const index = path.lastIndexOf('/');
  return index <= 0 ? '/' : path.slice(0, index);
}

export const basename = (path: string): string => path.slice(path.lastIndexOf('/') + 1) || '/';

export function extname(path: string): string {
  const name = basename(path);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** `/home/anjo/Projects` -> `~/Projects`, for the prompt. */
export function tildify(path: string, home: string = HOME): string {
  if (path === home) return '~';
  return path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path;
}

export const isInside = (parent: string, child: string): boolean =>
  child === parent || child.startsWith(parent === '/' ? '/' : `${parent}/`);

/** A path is hidden when any of its segments starts with a dot. */
export const isHidden = (path: string): boolean =>
  segments(path).some((part) => part.startsWith('.'));
