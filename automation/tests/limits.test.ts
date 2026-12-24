import { afterEach, describe, expect, it } from 'vitest';
import { REFS } from '../engine/land.ts';
import { task, Yard } from './yard.ts';

let yard: Yard;
afterEach(() => yard.close());

describe('when there is nothing to do', () => {
  it('says that enough has landed today', async () => {
    yard = new Yard([task(1), task(2), task(3)]);
    for (const [id, name] of [
      ['MX-0001', 'one'],
      ['MX-0002', 'two'],
      ['MX-0003', 'three'],
    ] as const) {
      yard.finish(id, { [`src/${name}.txt`]: name });
    }
    await yard.land();
    yard.git.run(['reset', '--hard', '--quiet', REFS.main]);
    yard.git.run(['branch', '--force', 'next', REFS.next]);

    const second = await yard.land();
    expect(second.landed).toEqual([]);
    expect(second.reason).toBe('2 tasks have landed today, which is enough');
    expect(second.stock).toBe(1);

    // Somebody may ask for more, but the limit of the day stays.
    const third = await yard.land({ count: 5 });
    expect(third.landed.map(({ task }) => task)).toEqual(['MX-0003']);
  });

  it('does not count what landed on other days', async () => {
    yard = new Yard([task(1)]);
    yard.write('src/old.txt', 'old\n');
    yard.commit('feat(utilities): add old\n\nTask: MX-0009', new Date(Date.now() - 30 * 3_600_000));
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    expect((await yard.land()).landed).toHaveLength(1);
  });

  it('says so when nothing is finished', async () => {
    yard = new Yard([task(1)]);
    expect((await yard.land()).reason).toBe('There is no next branch, so nothing is ready');
  });

  it('waits for tasks that are not there yet', async () => {
    yard = new Yard([task(1), task(2, { dependencies: ['MX-0001'] })]);
    yard.finish('MX-0002', { 'src/two.txt': '2\n' });
    const report = await yard.land();
    expect(report.reason).toBe('No finished task is ready to land');
    expect(report.waiting).toEqual([{ task: 'MX-0002', reason: 'waits for MX-0001' }]);
  });
});
