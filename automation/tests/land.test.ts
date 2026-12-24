import { afterEach, describe, expect, it } from 'vitest';
import { REFS } from '../engine/land.ts';
import type { Progress } from '../engine/types.ts';
import { AUTHOR, task, Yard } from './yard.ts';

let yard: Yard;
afterEach(() => yard.close());

const progressAt = (commit: string) =>
  JSON.parse(yard.show(commit, 'roadmap/progress.json')!) as Progress;

describe('land', () => {
  it('turns finished tasks into commits on top of main', async () => {
    yard = new Yard([task(1), task(2), task(3)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    yard.finish('MX-0002', { 'src/two.txt': '2\n' }, 'fix(utilities): repair two');
    yard.finish('MX-0003', { 'src/three.txt': '3\n' });

    const report = await yard.land();
    expect(report.landed.map(({ task }) => task)).toEqual(['MX-0001', 'MX-0002']);
    expect(report.reason).toBeUndefined();
    expect(report.stock).toBe(1);
    expect(yard.subjects(`main..${REFS.main}`)).toEqual([
      'feat(utilities): add MX-0001',
      'fix(utilities): repair two',
    ]);
    // Everything that belongs to a task is part of its commit.
    expect(yard.git.lines(['show', '--name-only', '--format=', `${REFS.main}~1`])).toEqual([
      'CHANGELOG.md',
      'docs/commands.md',
      'roadmap/progress.json',
      'src/one.txt',
    ]);
    expect(yard.show(REFS.main, 'CHANGELOG.md')).toContain(
      '## [Unreleased]\n\n### Added\n\n- The command number 1.\n\n### Fixed\n\n- The command number 2.\n\n## [0.1.0]',
    );
    expect(Object.keys(progressAt(REFS.main).completed)).toEqual(['MX-0001', 'MX-0002']);
    // The rest waits on top of the new main.
    expect(yard.subjects(`${REFS.main}..${REFS.next}`)).toEqual(['feat(utilities): add MX-0003']);
    // Nobody but the author appears, and the checkout has not been touched.
    expect(yard.git.run(['log', '--format=%an %ae %cn %ce', '-1', REFS.main])).toBe(
      [AUTHOR.name, AUTHOR.email, AUTHOR.name, AUTHOR.email].join(' '),
    );
    expect(yard.git.run(['status', '--porcelain'])).toBe('');
    expect(yard.git.lines(['worktree', 'list'])).toHaveLength(1);
  });

  it('dates a commit with the moment it lands', async () => {
    yard = new Yard([task(1)]);
    yard.git.run(['switch', '--quiet', '-c', 'next']);
    yard.write('src/one.txt', '1\n');
    yard.commit('feat(utilities): add one\n\nTask: MX-0001', new Date('2020-02-02T02:02:02Z'));
    yard.git.run(['switch', '--quiet', 'main']);
    await yard.land();
    const [author, committer] = yard.git
      .run(['log', '-1', '--format=%at %ct', REFS.main])
      .split(' ')
      .map(Number);
    expect(Math.abs(Date.now() / 1000 - author!)).toBeLessThan(60);
    expect(committer! - author!).toBeLessThan(5);
  });

  it('takes important tasks first, but never before the ones they need', async () => {
    yard = new Yard([task(1), task(2, { priority: 1, dependencies: ['MX-0003'] }), task(3)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    yard.finish('MX-0002', { 'src/two.txt': '2\n' });
    yard.finish('MX-0003', { 'src/three.txt': '3\n' });
    const report = await yard.land({ count: 3 });
    expect(report.landed.map(({ task }) => task)).toEqual(['MX-0001', 'MX-0003', 'MX-0002']);
  });

  it('skips a task that fails, remembers why, and carries on', async () => {
    yard = new Yard([task(1), task(2)]);
    yard.finish('MX-0001', { 'src/broken.txt': 'oh no\n' });
    yard.finish('MX-0002', { 'src/two.txt': '2\n' });
    const report = await yard.land();
    expect(report.landed.map(({ task }) => task)).toEqual(['MX-0002']);
    expect(report.failed).toEqual([{ task: 'MX-0001', reason: 'test: 1 failed', parked: false }]);
    expect(yard.show(REFS.main, 'src/broken.txt')).toBeUndefined();
    expect(yard.git.run(['log', '-1', '--format=%B', REFS.next])).toContain(
      'Task: MX-0001\nAttempt: test: 1 failed',
    );
  });

  it('parks a task that keeps failing', async () => {
    yard = new Yard([task(1)], { maxAttempts: 2 });
    yard.finish('MX-0001', { 'src/broken.txt': 'oh no\n' });
    const first = await yard.land();
    expect(first.reason).toBe('No finished task has passed the checks');
    yard.git.run(['branch', '--force', 'next', REFS.next]);

    const second = await yard.land();
    expect(second.failed).toEqual([{ task: 'MX-0001', reason: 'test: 1 failed', parked: true }]);
    expect(yard.subjects(`main..${REFS.next}`)).toEqual([]);
    expect(yard.subjects(`main..${REFS.parked}MX-0001`)).toEqual(['feat(utilities): add MX-0001']);
  });

  it('finds the task that only breaks together with the browser', async () => {
    yard = new Yard([task(1), task(2), task(3)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    yard.finish('MX-0002', { 'src/ugly.txt': '2\n' });
    yard.finish('MX-0003', { 'src/three.txt': '3\n' });
    const report = await yard.land({ count: 3 });
    expect(report.landed.map(({ task }) => task)).toEqual(['MX-0001']);
    expect(report.failed.map(({ task }) => task)).toEqual(['MX-0002']);
    // The third one has done nothing wrong.
    expect(report.waiting).toEqual([{ task: 'MX-0003', reason: 'has its turn on another day' }]);
  });

  it('blames nobody when main itself is broken', async () => {
    yard = new Yard([task(1)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    const report = await yard.land({ check: async () => 'types: 3 errors' });
    expect(report.reason).toBe('main does not pass its own checks: types: 3 errors');
    expect(report.failed).toEqual([]);
    expect(yard.git.resolve(REFS.next)).toBeUndefined();
  });
});
