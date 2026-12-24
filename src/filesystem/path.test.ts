import { describe, expect, it } from 'vitest';
import {
  basename,
  dirname,
  extname,
  isHidden,
  isInside,
  normalize,
  resolvePath,
  tildify,
} from './path.ts';

describe('paths', () => {
  it.each([
    ['/', '/'],
    ['/a/./b/../c', '/a/c'],
    ['/../../x', '/x'],
    ['//a///b/', '/a/b'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalize(input)).toBe(expected);
  });

  it.each([
    ['docs', '/home/anjo/docs'],
    ['../macan', '/home/macan'],
    ['/etc', '/etc'],
    ['~', '/home/anjo'],
    ['~/x', '/home/anjo/x'],
    ['~x', '/home/anjo/~x'],
    ['.', '/home/anjo'],
  ])('resolves %s from home to %s', (input, expected) => {
    expect(resolvePath('/home/anjo', input)).toBe(expected);
  });

  it('splits names, parents and extensions', () => {
    expect(basename('/a/b.txt')).toBe('b.txt');
    expect(basename('/')).toBe('/');
    expect(dirname('/a')).toBe('/');
    expect(dirname('/a/b')).toBe('/a');
    expect(extname('/a/b.TXT')).toBe('txt');
    expect(extname('/a/.bashrc')).toBe('');
  });

  it('knows about home, nesting and hidden parts', () => {
    expect(tildify('/home/anjo/x')).toBe('~/x');
    expect(tildify('/home/anjolino')).toBe('/home/anjolino');
    expect(isInside('/a', '/a/b')).toBe(true);
    expect(isInside('/a', '/ab')).toBe(false);
    expect(isInside('/', '/ab')).toBe(true);
    expect(isHidden('/home/anjo/.macan/diary.txt')).toBe(true);
    expect(isHidden('/etc/motd')).toBe(false);
  });
});
