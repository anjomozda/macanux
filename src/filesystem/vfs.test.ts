import { beforeEach, describe, expect, it } from 'vitest';
import { FsError } from './errors.ts';
import { FileSystem, formatMode, ROOT_USER } from './vfs.ts';

let fs: FileSystem;
let clock: number;

const code = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    if (error instanceof FsError) return error.code;
    throw error;
  }
  return 'OK';
};

beforeEach(() => {
  clock = 1_000;
  fs = new FileSystem({ now: () => clock, capacity: 1_000 });
  fs.asRoot(() => {
    fs.mkdir('/home');
    fs.mkdir('/home/anjo', { owner: 'anjo' });
    fs.mkdir('/etc');
    fs.writeFile('/etc/hostname', 'macanux\n');
    fs.writeFile('/etc/shadow', 'nope', { mode: 0o600 });
  });
});

describe('files and directories', () => {
  it('writes, appends and reads back text', () => {
    fs.writeFile('/home/anjo/a.txt', 'one\n');
    fs.writeFile('/home/anjo/a.txt', 'two\n', { append: true });
    expect(fs.readText('/home/anjo/a.txt')).toBe('one\ntwo\n');
    expect(fs.stat('/home/anjo/a.txt')).toMatchObject({ kind: 'file', size: 8, owner: 'anjo' });
  });

  it('keeps binary content intact and counts bytes, not characters', () => {
    fs.writeFile('/home/anjo/b.bin', new Uint8Array([0, 255, 10]));
    expect([...fs.readBytes('/home/anjo/b.bin')]).toEqual([0, 255, 10]);
    fs.writeFile('/home/anjo/u.txt', 'č');
    expect(fs.stat('/home/anjo/u.txt').size).toBe(2);
  });

  it('creates missing parents only when asked to', () => {
    expect(code(() => fs.mkdir('/home/anjo/a/b'))).toBe('ENOENT');
    fs.mkdir('/home/anjo/a/b/c', { parents: true });
    expect(fs.isDir('/home/anjo/a/b/c')).toBe(true);
    expect(code(() => fs.mkdir('/home/anjo/a'))).toBe('EEXIST');
  });

  it('refuses to treat files as directories and the other way round', () => {
    fs.writeFile('/home/anjo/f', 'x');
    expect(code(() => fs.readText('/home/anjo'))).toBe('EISDIR');
    expect(code(() => fs.readdir('/home/anjo/f'))).toBe('ENOTDIR');
    expect(code(() => fs.writeFile('/home/anjo/f/g', 'x'))).toBe('ENOTDIR');
  });

  it('removes non-empty directories only recursively', () => {
    fs.mkdir('/home/anjo/d/e', { parents: true });
    expect(code(() => fs.remove('/home/anjo/d'))).toBe('ENOTEMPTY');
    fs.remove('/home/anjo/d', { recursive: true });
    expect(fs.exists('/home/anjo/d')).toBe(false);
    expect(code(() => fs.remove('/'))).toBe('EPERM');
  });
});

describe('move and copy', () => {
  it('moves a tree and refuses to move it into itself', () => {
    fs.mkdir('/home/anjo/d');
    fs.writeFile('/home/anjo/d/f', 'x');
    expect(code(() => fs.move('/home/anjo/d', '/home/anjo/d/sub'))).toBe('EINVAL');
    fs.move('/home/anjo/d', '/home/anjo/e');
    expect(fs.readText('/home/anjo/e/f')).toBe('x');
    expect(fs.exists('/home/anjo/d')).toBe(false);
  });

  it('copies deeply: the copy does not follow later edits', () => {
    fs.mkdir('/home/anjo/d');
    fs.writeFile('/home/anjo/d/f', 'x');
    fs.copy('/home/anjo/d', '/home/anjo/e');
    fs.writeFile('/home/anjo/d/f', 'changed');
    expect(fs.readText('/home/anjo/e/f')).toBe('x');
  });

  it('replaces an existing file but never a directory with a file', () => {
    fs.writeFile('/home/anjo/a', 'a');
    fs.writeFile('/home/anjo/b', 'b');
    fs.mkdir('/home/anjo/d');
    fs.move('/home/anjo/a', '/home/anjo/b');
    expect(fs.readText('/home/anjo/b')).toBe('a');
    expect(code(() => fs.move('/home/anjo/b', '/home/anjo/d'))).toBe('EISDIR');
  });

  it('gives copies of system files to the user who made them', () => {
    fs.copy('/etc/hostname', '/home/anjo/hostname');
    expect(fs.stat('/home/anjo/hostname').owner).toBe('anjo');
  });
});

describe('permissions', () => {
  it('protects system files from the user but not from the cat', () => {
    expect(code(() => fs.writeFile('/etc/hostname', 'mine'))).toBe('EACCES');
    expect(code(() => fs.writeFile('/etc/new', 'x'))).toBe('EACCES');
    expect(code(() => fs.readText('/etc/shadow'))).toBe('EACCES');
    expect(code(() => fs.remove('/etc/hostname'))).toBe('EACCES');
    expect(fs.asRoot(() => fs.readText('/etc/shadow'))).toBe('nope');
    expect(fs.actor).toBe('anjo');
  });

  it('applies chmod and lets only the owner use it', () => {
    fs.writeFile('/home/anjo/f', 'x');
    fs.chmod('/home/anjo/f', 0o000);
    expect(code(() => fs.readText('/home/anjo/f'))).toBe('EACCES');
    expect(code(() => fs.chmod('/etc/hostname', 0o777))).toBe('EPERM');
    expect(formatMode('dir', 0o755)).toBe('drwxr-xr-x');
    expect(formatMode('file', 0o640)).toBe('-rw-r-----');
  });

  it('hands out the same disk to several users with different rights', () => {
    const root = fs.as(ROOT_USER);
    root.writeFile('/etc/shared', 'from the cat');
    expect(fs.readText('/etc/shared')).toBe('from the cat');
    expect(fs.stat('/etc/shared').owner).toBe(ROOT_USER);
    expect(code(() => fs.writeFile('/etc/shared', 'mine now'))).toBe('EACCES');
    fs.writeFile('/home/anjo/x', '12345');
    expect(root.used).toBe(fs.used);
  });

  it('drops root rights even when the work fails', () => {
    expect(() =>
      fs.asRoot(() => {
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(fs.actor).toBe('anjo');
  });
});

describe('capacity', () => {
  it('refuses writes over the limit and gives space back after a delete', () => {
    const before = fs.used;
    fs.writeFile('/home/anjo/big', 'x'.repeat(900));
    expect(code(() => fs.writeFile('/home/anjo/more', 'x'.repeat(200)))).toBe('ENOSPC');
    expect(fs.exists('/home/anjo/more')).toBe(false);
    fs.remove('/home/anjo/big');
    expect(fs.used).toBe(before);
  });
});

describe('devices and storage records', () => {
  it('computes device content on every read and never stores it', () => {
    let ticks = 0;
    fs.asRoot(() => fs.mkdir('/proc', { volatile: true }));
    fs.mountDevice('/proc/ticks', { read: () => String(++ticks) });
    expect(fs.readText('/proc/ticks')).toBe('1');
    expect(fs.readText('/proc/ticks')).toBe('2');
    expect(fs.records().some((record) => record.path.startsWith('/proc'))).toBe(false);
    expect(code(() => fs.asRoot(() => fs.writeFile('/proc/ticks', 'x')))).toBe('EPERM');
  });

  it('round-trips through records', () => {
    fs.mkdir('/home/anjo/d');
    fs.writeFile('/home/anjo/d/f', 'hello', { mode: 0o600 });
    const copy = new FileSystem({ now: () => 5 });
    copy.restore(fs.records().reverse());
    expect(copy.readText('/home/anjo/d/f')).toBe('hello');
    expect(copy.stat('/home/anjo/d/f')).toEqual(fs.stat('/home/anjo/d/f'));
    expect(copy.used).toBe(fs.used);
  });

  it('announces every changed path so storage can follow', () => {
    const log: string[] = [];
    fs.events.on('put', ({ path }) => log.push(`+${path}`));
    fs.events.on('remove', ({ path }) => log.push(`-${path}`));
    fs.mkdir('/home/anjo/d');
    fs.writeFile('/home/anjo/d/f', 'x');
    log.length = 0;
    fs.move('/home/anjo/d', '/home/anjo/e');
    expect(log).toContain('-/home/anjo/d');
    expect(log).toContain('+/home/anjo/e');
    expect(log).toContain('+/home/anjo/e/f');
  });
});
