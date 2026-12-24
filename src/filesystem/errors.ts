const MESSAGES = {
  EACCES: 'Permission denied',
  EBUSY: 'Device or resource busy',
  EEXIST: 'File exists',
  EINVAL: 'Invalid argument',
  EISDIR: 'Is a directory',
  ENOENT: 'No such file or directory',
  ENOSPC: 'No space left on device',
  ENOTDIR: 'Not a directory',
  ENOTEMPTY: 'Directory not empty',
  EPERM: 'Operation not permitted',
  EROFS: 'Read-only file system',
} as const;

export type FsErrorCode = keyof typeof MESSAGES;

/** Carries a POSIX-style code so commands can react to it and still print a familiar message. */
export class FsError extends Error {
  readonly code: FsErrorCode;
  readonly path: string;

  constructor(code: FsErrorCode, path: string) {
    super(`${path}: ${MESSAGES[code]}`);
    this.name = 'FsError';
    this.code = code;
    this.path = path;
  }

  /** The message without the path, for commands that name the path themselves. */
  get reason(): string {
    return MESSAGES[this.code];
  }
}
