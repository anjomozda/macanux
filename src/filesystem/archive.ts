import { normalize } from './path.ts';
import type { FileSystem, FsRecord } from './vfs.ts';

/** Everything on the disk in one JSON document. */
interface Archive {
  format: 'macanux-backup';
  version: 1;
  createdAt: string;
  entries: ArchivedEntry[];
}

interface ArchivedEntry extends Omit<FsRecord, 'data'> {
  text?: string;
  base64?: string;
}

const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const fromBase64 = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

export function createArchive(fs: FileSystem, now: number): string {
  const entries = fs.records().map(({ data, ...entry }): ArchivedEntry => {
    if (data === undefined) return entry;
    return typeof data === 'string'
      ? { ...entry, text: data }
      : { ...entry, base64: toBase64(data) };
  });
  const archive: Archive = {
    format: 'macanux-backup',
    version: 1,
    createdAt: new Date(now).toISOString(),
    entries,
  };
  return JSON.stringify(archive, null, 1);
}

export class ArchiveError extends Error {
  override name = 'ArchiveError';
}

const isEntry = (value: unknown): value is ArchivedEntry => {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Partial<Record<keyof ArchivedEntry, unknown>>;
  return (
    typeof entry.path === 'string' &&
    entry.path.startsWith('/') &&
    normalize(entry.path) === entry.path &&
    entry.path !== '/' &&
    (entry.kind === 'dir' || entry.kind === 'file') &&
    typeof entry.mode === 'number' &&
    typeof entry.owner === 'string' &&
    typeof entry.group === 'string' &&
    typeof entry.mtime === 'number' &&
    typeof entry.birth === 'number' &&
    (entry.text === undefined || typeof entry.text === 'string') &&
    (entry.base64 === undefined || typeof entry.base64 === 'string')
  );
};

/** Reads a backup that may have been edited, cut off or invented. Nothing is written yet. */
export function readArchive(text: string): { createdAt: string; records: FsRecord[] } {
  let archive: Partial<Archive>;
  try {
    archive = JSON.parse(text) as Partial<Archive>;
  } catch {
    throw new ArchiveError('this is not a Macanux backup');
  }
  if (archive?.format !== 'macanux-backup' || !Array.isArray(archive.entries)) {
    throw new ArchiveError('this is not a Macanux backup');
  }
  if (archive.version !== 1) {
    throw new ArchiveError('this backup was made by a newer version of Macanux');
  }
  if (!archive.entries.every(isEntry)) throw new ArchiveError('this backup is damaged');
  const records = archive.entries.map((entry): FsRecord => {
    const { path, kind, mode, owner, group, mtime, birth } = entry;
    const record: FsRecord = { path, kind, mode: mode & 0o777, owner, group, mtime, birth };
    if (kind === 'file') {
      try {
        record.data = entry.base64 === undefined ? (entry.text ?? '') : fromBase64(entry.base64);
      } catch {
        throw new ArchiveError(`this backup is damaged at ${path}`);
      }
    }
    return record;
  });
  return { createdAt: archive.createdAt ?? '', records };
}
