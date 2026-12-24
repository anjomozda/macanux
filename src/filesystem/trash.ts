import { basename, dirname, HOME, joinPath } from './path.ts';
import type { FileSystem } from './vfs.ts';

/**
 * `rm` moves things here first. Every entry is stored under its own number next to a
 * `.info` file that remembers where it came from.
 */
export const TRASH = `${HOME}/.trash`;

export interface TrashEntry {
  id: string;
  name: string;
  from: string;
  deletedAt: number;
}

export function listTrash(fs: FileSystem): TrashEntry[] {
  if (!fs.isDir(TRASH)) return [];
  const entries: TrashEntry[] = [];
  for (const stat of fs.readdir(TRASH)) {
    if (!stat.name.endsWith('.info')) continue;
    const id = stat.name.slice(0, -'.info'.length);
    const from = fs.readText(stat.path).trim();
    if (from && fs.exists(joinPath(TRASH, id))) {
      entries.push({ id, name: basename(from), from, deletedAt: stat.mtime });
    }
  }
  return entries.sort((a, b) => Number(b.id) - Number(a.id));
}

export function moveToTrash(fs: FileSystem, path: string): TrashEntry {
  fs.mkdir(TRASH, { parents: true, mode: 0o700 });
  const highest = fs
    .readdir(TRASH)
    .reduce((max, stat) => Math.max(max, Number.parseInt(stat.name, 10) || 0), 0);
  const id = String(highest + 1);
  fs.move(path, joinPath(TRASH, id));
  fs.writeFile(joinPath(TRASH, `${id}.info`), `${path}\n`);
  return { id, name: basename(path), from: path, deletedAt: fs.stat(joinPath(TRASH, id)).mtime };
}

/** Puts an entry back where it was. When something took its place, a number is added. */
export function restoreFromTrash(fs: FileSystem, entry: TrashEntry): string {
  const parent = dirname(entry.from);
  fs.mkdir(parent, { parents: true });
  let target = entry.from;
  for (let n = 1; fs.exists(target); n++) target = `${entry.from}.${n}`;
  fs.move(joinPath(TRASH, entry.id), target);
  fs.remove(joinPath(TRASH, `${entry.id}.info`));
  return target;
}

export function emptyTrash(fs: FileSystem): number {
  const count = listTrash(fs).length;
  if (fs.isDir(TRASH)) {
    for (const stat of fs.readdir(TRASH)) fs.remove(stat.path, { recursive: true });
  }
  return count;
}
