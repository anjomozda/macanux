import type { Storage } from '../../storage/types.ts';
import { DEFAULT_USER, ROOT_USER, type FileSystem } from '../vfs.ts';
import { HOME, isInside } from '../path.ts';
import { ATTRIBUTES, DIRECTORIES } from './attributes.ts';

/** `seed/disk/` mirrors the disk of a new machine: `disk/etc/motd` becomes `/etc/motd`. */
const sources = import.meta.glob<string>('./disk/**/*', {
  eager: true,
  query: '?raw',
  import: 'default',
  exhaustive: true,
});

export const seedFiles: ReadonlyMap<string, string> = new Map(
  Object.entries(sources).map(([source, text]) => [source.slice('./disk'.length), text]),
);

/** FNV-1a. Only used to notice that a file is no longer the one we shipped. */
export function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return `${hash.toString(36)}-${text.length}`;
}

const ownerOf = (path: string): string => (isInside(HOME, path) ? DEFAULT_USER : ROOT_USER);

/**
 * Puts the files of this version on the disk. New files are added and shipped files are
 * updated, but a file that the user has edited or deleted is left alone.
 */
export async function applySeed(
  fs: FileSystem,
  storage: Storage,
  files: ReadonlyMap<string, string> = seedFiles,
): Promise<void> {
  const shipped = (await storage.get<Record<string, string>>('kv', 'seed')) ?? {};
  const next: Record<string, string> = {};

  fs.asRoot(() => {
    for (const path of DIRECTORIES) {
      if (path in shipped) continue;
      const { mode, mtime } = ATTRIBUTES[path] ?? {};
      fs.mkdir(path, {
        parents: true,
        owner: ownerOf(path),
        ...(mode === undefined ? {} : { mode }),
        ...(mtime === undefined ? {} : { mtime }),
      });
    }
    for (const [path, text] of files) {
      const hash = fingerprint(text);
      const before = shipped[path];
      next[path] = hash;
      if (before === hash) continue;
      const untouched =
        before !== undefined && fs.isFile(path) && fingerprint(fs.readText(path)) === before;
      if (before !== undefined && !untouched) continue;
      if (before === undefined && fs.exists(path)) continue;
      const parent = path.slice(0, path.lastIndexOf('/')) || '/';
      if (!fs.exists(parent)) fs.mkdir(parent, { parents: true, owner: ownerOf(parent) });
      fs.writeFile(path, text, { owner: ownerOf(path), ...ATTRIBUTES[path] });
    }
  });

  for (const path of DIRECTORIES) next[path] = 'dir';
  await storage.write('kv', { put: [['seed', { ...shipped, ...next }]] });
}
