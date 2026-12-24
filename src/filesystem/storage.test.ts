import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { IndexedDbStorage, MemoryStorage, type Storage } from '../storage/index.ts';
import { persistedStore } from '../storage/persisted.ts';
import { expandGlob, globToRegExp } from './glob.ts';
import { loadDisk, syncDisk } from './persistence.ts';
import { emptyTrash, listTrash, moveToTrash, restoreFromTrash, TRASH } from './trash.ts';
import { FileSystem } from './vfs.ts';

const machine = (): FileSystem => {
  const fs = new FileSystem();
  fs.asRoot(() => fs.mkdir('/home/anjo', { parents: true, owner: 'anjo' }));
  return fs;
};

describe.each([
  ['memory', async (): Promise<Storage> => new MemoryStorage()],
  ['indexeddb', async (): Promise<Storage> => IndexedDbStorage.open(new IDBFactory())],
])('disk persistence on %s', (_name, open) => {
  let storage: Storage;
  beforeEach(async () => {
    storage = await open();
  });

  it('brings files back after a reboot, including binary ones', async () => {
    const fs = machine();
    const disk = syncDisk(fs, storage);
    fs.mkdir('/home/anjo/notes');
    fs.writeFile('/home/anjo/notes/a.txt', 'remember me');
    fs.writeFile('/home/anjo/b.bin', new Uint8Array([1, 2, 255]));
    await disk.flush();

    const next = new FileSystem();
    expect(await loadDisk(next, storage)).toBe(true);
    expect(next.readText('/home/anjo/notes/a.txt')).toBe('remember me');
    expect([...next.readBytes('/home/anjo/b.bin')]).toEqual([1, 2, 255]);
  });

  it('forgets whole directories that were removed or moved', async () => {
    const fs = machine();
    const disk = syncDisk(fs, storage);
    fs.mkdir('/home/anjo/old/deep', { parents: true });
    fs.writeFile('/home/anjo/old/deep/f', 'x');
    await disk.flush();
    fs.move('/home/anjo/old', '/home/anjo/new');
    await disk.flush();

    const next = new FileSystem();
    await loadDisk(next, storage);
    expect(next.exists('/home/anjo/old')).toBe(false);
    expect(next.readText('/home/anjo/new/deep/f')).toBe('x');
  });

  it('reports an unused machine', async () => {
    expect(await loadDisk(new FileSystem(), storage)).toBe(false);
  });

  it('remembers single values and lets old data be repaired', async () => {
    const revive = (saved: unknown) => (typeof saved === 'number' ? saved : 7);
    const store = await persistedStore(storage, 'answer', revive);
    expect(store.get()).toBe(7);
    store.set(41);
    store.set((n) => n + 1);
    await store.flush();
    expect((await persistedStore(storage, 'answer', revive)).get()).toBe(42);
    await storage.write('kv', { put: [['answer', { broken: true }]] });
    expect((await persistedStore(storage, 'answer', revive)).get()).toBe(7);
  });
});

describe('globs', () => {
  it.each([
    ['*.txt', 'a.txt', true],
    ['*.txt', 'a.txt.bak', false],
    ['a?c', 'abc', true],
    ['[a-c]*', 'bird', true],
    ['[!a-c]*', 'bird', false],
    ['a.b', 'axb', false],
    ['[z-a]', '[z-a]', true],
  ])('%s against %s is %s', (pattern, name, expected) => {
    expect(globToRegExp(pattern).test(name)).toBe(expected);
  });

  it('keeps the way a path was written and skips dotfiles', () => {
    const fs = machine();
    fs.mkdir('/home/anjo/src');
    for (const name of ['a.ts', 'b.ts', '.hidden.ts', 'c.md']) {
      fs.writeFile(`/home/anjo/src/${name}`, '');
    }
    const expand = (pattern: string) => expandGlob(fs, '/home/anjo', pattern);
    expect(expand('src/*.ts')).toEqual(['src/a.ts', 'src/b.ts']);
    expect(expand('*/*.md')).toEqual(['src/c.md']);
    expect(expand('src/.*')).toEqual(['src/.hidden.ts']);
    expect(expand('/home/anjo/s*')).toEqual(['/home/anjo/src']);
    expect(expand('~/s*')).toEqual(['~/src']);
    expect(expand('nothing*')).toEqual([]);
  });
});

describe('trash', () => {
  it('restores to the original place and never overwrites', () => {
    const fs = machine();
    fs.writeFile('/home/anjo/a.txt', 'first');
    moveToTrash(fs, '/home/anjo/a.txt');
    expect(fs.exists('/home/anjo/a.txt')).toBe(false);
    fs.writeFile('/home/anjo/a.txt', 'second');
    const [entry] = listTrash(fs);
    expect(entry).toMatchObject({ name: 'a.txt', from: '/home/anjo/a.txt' });
    expect(restoreFromTrash(fs, entry!)).toBe('/home/anjo/a.txt.1');
    expect(fs.readText('/home/anjo/a.txt')).toBe('second');
    expect(fs.readText('/home/anjo/a.txt.1')).toBe('first');
    expect(listTrash(fs)).toEqual([]);
  });

  it('keeps equal names apart and can be emptied', () => {
    const fs = machine();
    for (const text of ['1', '2']) {
      fs.writeFile('/home/anjo/same', text);
      moveToTrash(fs, '/home/anjo/same');
    }
    expect(listTrash(fs).map((entry) => entry.id)).toEqual(['2', '1']);
    expect(emptyTrash(fs)).toBe(2);
    expect(fs.readdir(TRASH)).toEqual([]);
  });
});
