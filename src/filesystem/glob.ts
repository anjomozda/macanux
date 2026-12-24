import { isInside, joinPath, resolvePath, segments } from './path.ts';
import type { FileSystem } from './vfs.ts';

export const hasGlob = (text: string): boolean => /[*?[]/.test(text);

/** Turns one path segment such as `*.t?t` or `[a-c]*` into an anchored expression. */
export function globToRegExp(pattern: string): RegExp {
  let source = '';
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]!;
    if (char === '*') source += '.*';
    else if (char === '?') source += '.';
    else if (char === '[') {
      const end = pattern.indexOf(']', i + 2);
      if (end === -1) source += '\\[';
      else {
        const body = pattern.slice(i + 1, end).replace(/\\/g, '\\\\');
        source += `[${body.startsWith('!') ? `^${body.slice(1)}` : body}]`;
        i = end;
      }
    } else source += char.replace(/[.+^${}()|\\/]/g, '\\$&');
  }
  try {
    return new RegExp(`^${source}$`, 's');
  } catch {
    // An impossible range such as [z-a] matches only itself.
    return new RegExp(`^${pattern.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$`);
  }
}

/**
 * Expands a pattern to matching paths, written the way the user wrote them: a relative
 * pattern gives relative results. Dotfiles match only when the pattern names the dot.
 */
export function expandGlob(fs: FileSystem, cwd: string, pattern: string): string[] {
  const absolute = pattern.startsWith('/') || pattern.startsWith('~');
  const parts = pattern.split('/').filter((part) => part !== '');
  const start = pattern.startsWith('/') ? '/' : cwd;
  let matches: { path: string; shown: string }[] = [
    { path: start, shown: pattern.startsWith('/') ? '/' : '' },
  ];

  for (const [index, part] of parts.entries()) {
    const next: typeof matches = [];
    const last = index === parts.length - 1;
    for (const { path, shown } of matches) {
      const prefix = shown === '' || shown.endsWith('/') ? shown : `${shown}/`;
      if (!hasGlob(part)) {
        const target = index === 0 && part === '~' ? resolvePath(cwd, '~') : joinPath(path, part);
        if (fs.exists(target)) next.push({ path: target, shown: prefix + part });
        continue;
      }
      if (!fs.isDir(path)) continue;
      const expression = globToRegExp(part);
      for (const entry of list(fs, path)) {
        if (entry.name.startsWith('.') && !part.startsWith('.')) continue;
        if (!last && entry.kind !== 'dir') continue;
        if (expression.test(entry.name))
          next.push({ path: entry.path, shown: prefix + entry.name });
      }
    }
    matches = next;
  }
  if (absolute || parts.length > 0) return matches.map((match) => match.shown);
  return [];
}

function list(fs: FileSystem, path: string) {
  try {
    return fs.readdir(path);
  } catch {
    return [];
  }
}

/** Depth of `path` below `root`, for commands such as `tree -L` and `find -maxdepth`. */
export const depthBelow = (root: string, path: string): number =>
  isInside(root, path) ? segments(path).length - segments(root).length : 0;
