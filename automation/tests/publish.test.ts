import { afterEach, describe, expect, it } from 'vitest';
import { REFS } from '../engine/land.ts';
import { publish } from '../engine/publish.ts';
import { task, Yard } from './yard.ts';

let yard: Yard;
afterEach(() => yard.close());

const server = (branch: string) => {
  yard.git.run(['fetch', '--quiet', '--prune', 'origin']);
  return yard.git.resolve(`refs/remotes/origin/${branch}`);
};

describe('publish', () => {
  it('moves main and next together', async () => {
    yard = new Yard([task(1), task(2), task(3)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    yard.finish('MX-0002', { 'src/two.txt': '2\n' });
    yard.finish('MX-0003', { 'src/broken.txt': '3\n' });
    yard.push('main', 'next');
    const report = await yard.land({ count: 3 });
    expect(publish(yard.root, report)).toBe('published');
    expect(server('main')).toBe(yard.git.resolve(REFS.main));
    expect(server('next')).toBe(yard.git.resolve(REFS.next));
    expect(yard.subjects('origin/main..origin/next')).toEqual(['feat(utilities): add MX-0003']);
  });

  it('publishes nothing when somebody was faster', async () => {
    yard = new Yard([task(1)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    yard.push('main', 'next');
    const report = await yard.land();
    yard.write('src/cat.txt', 'very black\n');
    const theirs = yard.commit('fix(mascot): paint him again');
    yard.push('main');
    const next = server('next');
    expect(() => publish(yard.root, report)).toThrow(/stale info|rejected/);
    expect(server('main')).toBe(theirs);
    expect(server('next')).toBe(next);
  });

  it('lets main go alone when next cannot move, and does not land anything twice', async () => {
    yard = new Yard([task(1), task(2)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    yard.push('main', 'next');
    const report = await yard.land();
    // Somebody finishes another task while the train is on its way.
    const theirs = yard.finish('MX-0002', { 'src/two.txt': '2\n' });
    yard.push('next');

    expect(publish(yard.root, report)).toBe('main only');
    expect(server('main')).toBe(yard.git.resolve(REFS.main));
    expect(server('next')).toBe(theirs);

    yard.git.run(['reset', '--quiet', '--hard', 'origin/main']);
    const later = await yard.land();
    expect(later.landed.map((wagon) => wagon.task)).toEqual(['MX-0002']);
    expect(publish(yard.root, later)).toBe('published');
    expect(yard.subjects('origin/main..origin/next')).toEqual([]);
  });

  it('has nothing to do after a quiet run', async () => {
    yard = new Yard([task(1)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' }, 'feat(utilities): add one');
    const report = await yard.land({ count: 0 });
    expect(publish(yard.root, report)).toBe('nothing');
  });
});
