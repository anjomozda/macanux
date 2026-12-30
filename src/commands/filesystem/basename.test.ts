import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';
import { baseName } from './basename.ts';
import { dirName } from './dirname.ts';

describe('basename and dirname', () => {
  // The answers of GNU coreutils.
  it.each([
    ['/a/b.txt', 'b.txt', '/a'],
    ['/a/b/', 'b', '/a'],
    ['a//b', 'b', 'a'],
    ['/a', 'a', '/'],
    ['a/', 'a', '.'],
    ['a', 'a', '.'],
    ['.', '.', '.'],
    ['..', '..', '.'],
    ['/', '/', '/'],
    ['///', '/', '/'],
    ['', '', '.'],
  ])('takes "%s" apart', (path, base, dir) => {
    expect(baseName(path)).toBe(base);
    expect(dirName(path)).toBe(dir);
  });

  it.each([
    ['/a/b.txt', '.txt', 'b'],
    ['/a/b.txt/', '.txt', 'b'],
    ['.txt', '.txt', '.txt'],
    ['b.md', '.txt', 'b.md'],
    ['/', '/', '/'],
  ])('cuts the ending off "%s"', (path, suffix, base) => {
    expect(baseName(path, suffix)).toBe(base);
  });

  it('takes several paths at once', async () => {
    const machine = await createMachine();
    expect((await machine.run('basename /a/b.txt .txt')).out).toBe('b\n');
    expect((await machine.run('basename -a /a/b c/d')).out).toBe('b\nd\n');
    expect((await machine.run('basename -s .md x.md y/z.md')).out).toBe('x\nz\n');
    expect((await machine.run('dirname /a/b.txt c d/e/')).out).toBe('/a\n.\nd\n');
  });

  it('does not guess what a third argument is', async () => {
    const machine = await createMachine();
    expect((await machine.run('basename a b c')).status).toBe(2);
    expect((await machine.run('basename')).status).toBe(2);
    expect((await machine.run('dirname')).status).toBe(2);
  });
});
