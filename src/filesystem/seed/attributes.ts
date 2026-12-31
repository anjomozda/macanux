import { HOME } from '../path.ts';

export interface Attributes {
  mode?: number;
  mtime?: number;
}

/** Directories of a new machine, empty ones included. */
export const DIRECTORIES: readonly string[] = [
  '/etc',
  '/root',
  '/usr/share',
  '/var/log',
  '/var/spool/board',
  '/var/spool/clock',
  '/var/spool/tape',
  HOME,
  ...['Desktop', 'Documents', 'Downloads', 'Games', 'Pictures', 'Projects'].map(
    (name) => `${HOME}/${name}`,
  ),
  `${HOME}/.macan`,
];

const date = (text: string): number => Date.parse(`${text}Z`);

/** Files that are not simply "readable, written today". */
export const ATTRIBUTES: Readonly<Record<string, Attributes>> = {
  '/root': { mode: 0o700 },
  '/etc/shadow': { mode: 0o600 },
  [`${HOME}/Projects/hello/hello.sh`]: { mode: 0o755 },
  '/var/spool/tape': { mtime: date('1987-11-09T05:58:00') },
  '/var/spool/tape/strip.1': { mtime: date('1987-11-04T02:11:00') },
  '/var/spool/tape/strip.2': { mtime: date('1987-11-04T03:40:00') },
  '/var/spool/tape/strip.3': { mtime: date('1987-11-09T05:58:00') },
  '/var/spool/board': { mtime: date('1996-11-16T23:00:00') },
  '/var/spool/board/rules.txt': { mtime: date('1993-10-02T22:12:00') },
  '/var/spool/board/rules.cat': { mtime: date('1993-10-02T22:31:00') },
  '/var/spool/board/note.txt': { mtime: date('1993-10-03T00:05:00') },
  '/var/spool/board/calls.log': { mtime: date('1996-11-16T23:00:00') },
  '/var/spool/clock': { mtime: date('2001-04-01T00:00:00') },
  '/var/spool/clock/card.txt': { mtime: date('1997-03-10T07:40:00') },
  '/var/spool/clock/note.txt': { mtime: date('1998-01-19T17:55:00') },
  '/var/log/cat.log': { mtime: date('1991-04-30T23:59:00') },
};
