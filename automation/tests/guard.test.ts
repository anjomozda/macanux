import { afterEach, describe, expect, it } from 'vitest';
import { REFS } from '../engine/land.ts';
import { task, Yard } from './yard.ts';

let yard: Yard;
afterEach(() => yard.close());

describe('what a task may not do', () => {
  it.each([
    ['.github/workflows/daily.yml', 'is off limits for tasks'],
    ['automation/config.json', 'is off limits for tasks'],
    ['package.json', 'is off limits for tasks'],
    ['CHANGELOG.md', 'is written by the train'],
  ])('change %s', async (file, reason) => {
    yard = new Yard([task(1)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n', [file]: 'mine now\n' });
    const report = await yard.land();
    expect(report.landed).toEqual([]);
    expect(report.failed).toEqual([
      { task: 'MX-0001', reason: `${file} ${reason}`, parked: false },
    ]);
    expect(yard.git.resolve(REFS.main)).toBeUndefined();
  });

  it('move a file out of a protected place', async () => {
    yard = new Yard([task(1)]);
    yard.git.run(['switch', '--quiet', '-c', 'next']);
    yard.git.run(['mv', 'automation/config.json', 'src/config.json']);
    yard.commit('feat(utilities): take the rules home\n\nTask: MX-0001');
    yard.git.run(['switch', '--quiet', 'main']);
    const report = await yard.land();
    expect(report.failed[0]?.reason).toBe('automation/config.json is off limits for tasks');
  });
});

describe('conflicts', () => {
  it('parks a task that no longer fits, and keeps the work', async () => {
    yard = new Yard([task(1), task(2)]);
    yard.finish('MX-0001', { 'src/cat.txt': 'white\n' });
    yard.finish('MX-0002', { 'src/two.txt': '2\n' });
    yard.write('src/cat.txt', 'still black\n');
    yard.commit('fix(mascot): keep him black');

    const report = await yard.land();
    expect(report.landed.map(({ task }) => task)).toEqual(['MX-0002']);
    expect(report.failed).toEqual([
      {
        task: 'MX-0001',
        reason: 'It conflicts with newer changes in src/cat.txt',
        parked: true,
      },
    ]);
    expect(yard.show(`${REFS.parked}MX-0001`, 'src/cat.txt')).toBe('white');
  });
});
