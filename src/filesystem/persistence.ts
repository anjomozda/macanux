import type { Storage } from '../storage/types.ts';
import { isInside } from './path.ts';
import type { FileSystem, FsRecord } from './vfs.ts';

export interface DiskSync {
  /** Writes everything that is still waiting. */
  flush(): Promise<void>;
  stop(): void;
}

/** Loads saved files into `fs`. Returns false on a machine that has never been used. */
export async function loadDisk(fs: FileSystem, storage: Storage): Promise<boolean> {
  const records = await storage.all<FsRecord>('inodes');
  fs.restore(records);
  return records.length > 0;
}

/** Keeps storage in step with the filesystem. Changes are collected and written together. */
export function syncDisk(fs: FileSystem, storage: Storage, delay = 150): DiskSync {
  const dirty = new Set<string>();
  const removed = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();

  const write = async (): Promise<void> => {
    if (dirty.size === 0 && removed.size === 0) return;
    const roots = [...removed];
    const paths = [...dirty];
    removed.clear();
    dirty.clear();
    const put: [string, FsRecord][] = [];
    for (const path of paths) {
      const record = fs.asRoot(() => fs.record(path));
      if (record) put.push([path, record]);
    }
    try {
      if (roots.length > 0) {
        // A removed directory takes every record below it along.
        const known = await storage.all<FsRecord>('inodes');
        const gone = known
          .map((record) => record.path)
          .filter((path) => roots.some((root) => isInside(root, path)));
        await storage.write('inodes', { remove: gone, put });
      } else {
        await storage.write('inodes', { put });
      }
    } catch (error) {
      console.warn('[macanux] could not write to the disk', error);
    }
  };

  const flush = (): Promise<void> => {
    clearTimeout(timer);
    timer = undefined;
    writing = writing.then(write);
    return writing;
  };

  const schedule = () => {
    timer ??= setTimeout(() => void flush(), delay);
  };

  const offPut = fs.events.on('put', ({ path }) => {
    dirty.add(path);
    schedule();
  });
  const offRemove = fs.events.on('remove', ({ path }) => {
    removed.add(path);
    schedule();
  });

  return {
    flush,
    stop() {
      clearTimeout(timer);
      offPut();
      offRemove();
    },
  };
}
